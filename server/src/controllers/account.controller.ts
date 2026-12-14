import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import type { Db } from "../db/types.js";
import { users } from "../db/schema/users.js";
import { getHost, type AuthenticatedHost } from "../middlewares/requireAuth.js";
import {
  validateAccountDeletion,
  validateAvatar,
  validateEmailChange,
  validatePasswordChange,
  validateProfile,
  type FieldErrors,
} from "../validators/account.validator.js";
import { EmailTakenError, changeEmail, deleteRegisteredHost } from "../services/account.service.js";
import { hashPassword, verifyPassword } from "../services/password.service.js";
import { listActiveSessions, revokeHostSession, revokeOtherSessions } from "../services/session.service.js";
import { describeUserAgent } from "../helper/userAgent.js";
import { createSessionCookie, type AuthOptions } from "../helper/sessionCookie.js";
import { toUserResponse } from "./auth.controller.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sendFieldErrors(res: Response, fields: FieldErrors) {
  res.status(400).json({ error: "Please check the highlighted fields", fields });
}

/**
 * Credential changes need a Registered Host who just proved they know the password.
 * Answers 403 for a Guest and 400 for a wrong password, and returns false in both cases.
 */
async function checkCurrentPassword(
  res: Response,
  host: AuthenticatedHost,
  currentPassword: string,
  field = "currentPassword",
) {
  if (host.accountType !== "registered" || !host.passwordHash) {
    res.status(403).json({ error: "Sign up to manage your account credentials" });
    return false;
  }
  if (!(await verifyPassword(currentPassword, host.passwordHash))) {
    sendFieldErrors(res, { [field]: "Incorrect password" });
    return false;
  }
  return true;
}

export function createAccountController(db: Db, options: AuthOptions) {
  const cookie = createSessionCookie(options);

  /** PATCH /profile: `{ name }`. Guests can name themselves too. */
  async function updateProfile(req: Request, res: Response) {
    const result = validateProfile(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    try {
      const [host] = await db
        .update(users)
        .set({ name: result.value.name })
        .where(eq(users.id, getHost(res).id))
        .returning();
      res.status(200).json({ user: toUserResponse(host) });
    } catch (error) {
      console.error("update profile failed", error);
      res.status(500).json({ error: "Could not update your profile" });
    }
  }

  /** PUT /avatar: `{ image }` data URL. */
  async function updateAvatar(req: Request, res: Response) {
    const result = validateAvatar(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    await saveAvatar(res, result.value.image);
  }

  /** DELETE /avatar: back to the initials placeholder. */
  async function removeAvatar(_req: Request, res: Response) {
    await saveAvatar(res, null);
  }

  async function saveAvatar(res: Response, avatarUrl: string | null) {
    try {
      const [host] = await db
        .update(users)
        .set({ avatarUrl })
        .where(eq(users.id, getHost(res).id))
        .returning();
      res.status(200).json({ user: toUserResponse(host) });
    } catch (error) {
      console.error("update avatar failed", error);
      res.status(500).json({ error: "Could not update your profile picture" });
    }
  }

  /** PATCH /email: `{ email, currentPassword }`. Registered Hosts only. */
  async function updateEmail(req: Request, res: Response) {
    const result = validateEmailChange(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    try {
      const host = getHost(res);
      if (!(await checkCurrentPassword(res, host, result.value.currentPassword))) return;

      const updated = await changeEmail(db, host.id, result.value.email);
      res.status(200).json({ user: toUserResponse(updated) });
    } catch (error) {
      if (error instanceof EmailTakenError) {
        sendFieldErrors(res, { email: "An account with this email already exists" });
        return;
      }
      console.error("update email failed", error);
      res.status(500).json({ error: "Could not update your email" });
    }
  }

  /**
   * PATCH /password: `{ currentPassword, newPassword }`. Registered Hosts only.
   * Every other browser is signed out; this one keeps its Session.
   */
  async function updatePassword(req: Request, res: Response) {
    const result = validatePasswordChange(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    try {
      const host = getHost(res);
      if (!(await checkCurrentPassword(res, host, result.value.currentPassword))) return;

      const passwordHash = await hashPassword(result.value.newPassword);
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, host.id));
        await revokeOtherSessions(tx, host.id, cookie.read(req)!);
      });
      res.status(204).end();
    } catch (error) {
      console.error("update password failed", error);
      res.status(500).json({ error: "Could not update your password" });
    }
  }

  /** GET /sessions: where the Host is signed in, this browser first. */
  async function listSessions(req: Request, res: Response) {
    try {
      const rows = await listActiveSessions(db, getHost(res).id, cookie.read(req)!);
      res.status(200).json({
        sessions: rows.map(({ userAgent, ...session }) => ({ ...session, ...describeUserAgent(userAgent) })),
      });
    } catch (error) {
      console.error("list sessions failed", error);
      res.status(500).json({ error: "Could not load your sessions" });
    }
  }

  /** DELETE /sessions/:id: signs one other browser out. Use DELETE /auth/me for this one. */
  async function revokeSession(req: Request<{ id: string }>, res: Response) {
    const { id } = req.params;
    if (!UUID_PATTERN.test(id)) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    try {
      const outcome = await revokeHostSession(db, getHost(res).id, id, cookie.read(req)!);
      if (outcome === "not-found") res.status(404).json({ error: "Session not found" });
      else if (outcome === "current") res.status(400).json({ error: "Log out to end this browser's session" });
      else res.status(204).end();
    } catch (error) {
      console.error("revoke session failed", error);
      res.status(500).json({ error: "Could not sign that device out" });
    }
  }

  /** DELETE /sessions: signs out every browser except this one. */
  async function revokeOthers(req: Request, res: Response) {
    try {
      await revokeOtherSessions(db, getHost(res).id, cookie.read(req)!);
      res.status(204).end();
    } catch (error) {
      console.error("revoke other sessions failed", error);
      res.status(500).json({ error: "Could not sign out your other devices" });
    }
  }

  /** DELETE /: `{ password }`. Deletes the Registered Host and all their data, then signs out. */
  async function deleteAccount(req: Request, res: Response) {
    const result = validateAccountDeletion(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    try {
      const host = getHost(res);
      if (!(await checkCurrentPassword(res, host, result.value.password, "password"))) return;

      await deleteRegisteredHost(db, host.id);
      cookie.clear(res);
      res.status(204).end();
    } catch (error) {
      console.error("delete account failed", error);
      res.status(500).json({ error: "Could not delete your account" });
    }
  }

  return {
    deleteAccount,
    updateProfile,
    updateAvatar,
    removeAvatar,
    updateEmail,
    updatePassword,
    listSessions,
    revokeSession,
    revokeOthers,
  };
}
