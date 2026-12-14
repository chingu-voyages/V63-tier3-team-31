import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { users } from "../db/schema/users.js";
import {
  createSession,
  findSessionHost,
  revokeSession,
  validateSession,
} from "../services/session.service.js";
import { deleteGuest } from "../services/guest.service.js";
import {
  EmailTakenError,
  createRegisteredHost,
  findRegisteredHostByEmail,
  mergeGuestInto,
  upgradeGuest,
} from "../services/account.service.js";
import { getDummyPasswordHash, verifyPassword } from "../services/password.service.js";
import { validateLogin, validateSignUp, type AuthFieldErrors } from "../validators/auth.validator.js";
import { createSessionCookie, type AuthOptions } from "../helper/sessionCookie.js";

type UserRow = typeof users.$inferSelect;

export function toUserResponse(user: UserRow) {
  return {
    id: user.id,
    accountType: user.accountType,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
  };
}

export function createAuthController(db: Db, options: AuthOptions) {
  const cookie = createSessionCookie(options);

  /** POST /guest-login: Resumes this browser's valid Session, or starts a new Guest. */
  async function guestLogin(req: Request, res: Response) {
    try {
      const existingToken = cookie.read(req);
      if (existingToken) {
        const session = await validateSession(db, existingToken);
        if (session) {
          if (session.renewed) cookie.set(res, existingToken);
          res.status(200).json({ user: toUserResponse(session.user) });
          return;
        }
      }

      const { guest, token } = await db.transaction(async (tx) => {
        const [guest] = await tx.insert(users).values({ accountType: "guest" }).returning();
        const { token } = await createSession(tx, guest.id, req.get("user-agent"));
        return { guest, token };
      });

      cookie.set(res, token);
      res.status(201).json({ user: toUserResponse(guest) });
    } catch (error) {
      console.error("guest-login failed", error);
      res.status(500).json({ error: "Could not start guest session" });
    }
  }

  /** GET /me: The signed-in Host, or 401 when the browser has no valid Session. */
  async function getMe(req: Request, res: Response) {
    try {
      const token = cookie.read(req);
      const session = token ? await validateSession(db, token) : null;
      if (!token || !session) {
        res.status(401).json({ error: "Not signed in" });
        return;
      }

      if (session.renewed) cookie.set(res, token);
      res.status(200).json({ user: toUserResponse(session.user) });
    } catch (error) {
      console.error("get me failed", error);
      res.status(500).json({ error: "Could not load the current Host" });
    }
  }

  /**
   * DELETE /me: Signs out and clears the cookie. Idempotent.
   * A Registered Host only loses this browser's Session. A Guest can never get back in,
   * so the Guest and all their data (Events, Attendees, Sessions) are deleted.
   */
  async function signOut(req: Request, res: Response) {
    try {
      const token = cookie.read(req);
      if (token) {
        const host = await findSessionHost(db, token);
        const deleted = host?.accountType === "guest" && (await deleteGuest(db, host.id));
        if (!deleted) await revokeSession(db, token);
      }
      cookie.clear(res);
      res.status(204).end();
    } catch (error) {
      console.error("sign-out failed", error);
      res.status(500).json({ error: "Could not sign out" });
    }
  }

  function sendFieldErrors(res: Response, fields: AuthFieldErrors) {
    res.status(400).json({ error: "Please check the highlighted fields", fields });
  }

  /** Replaces this browser's Session with a fresh one for `userId` (prevents session fixation). */
  async function startFreshSession(req: Request, res: Response, userId: string) {
    const oldToken = cookie.read(req);
    if (oldToken) await revokeSession(db, oldToken);
    const { token } = await createSession(db, userId, req.get("user-agent"));
    cookie.set(res, token);
  }

  /**
   * POST /register: `{ email, password, name? }`.
   * - Signed in as a Guest: Upgrade — the same Host becomes registered and keeps all their data (200).
   * - Not signed in: creates a new Registered Host (201).
   * - Already a Registered Host: 409.
   */
  async function register(req: Request, res: Response) {
    const result = validateSignUp(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    try {
      const token = cookie.read(req);
      const session = token ? await validateSession(db, token) : null;

      if (session?.user.accountType === "registered") {
        res.status(409).json({ error: "You are already signed in to an account" });
        return;
      }

      if (session) {
        const host = await upgradeGuest(db, session.user.id, result.value);
        if (!host) {
          res.status(409).json({ error: "You are already signed in to an account" });
          return;
        }
        await startFreshSession(req, res, host.id);
        res.status(200).json({ user: toUserResponse(host), upgraded: true });
        return;
      }

      const host = await createRegisteredHost(db, result.value);
      await startFreshSession(req, res, host.id);
      res.status(201).json({ user: toUserResponse(host), upgraded: false });
    } catch (error) {
      if (error instanceof EmailTakenError) {
        res.status(409).json({
          error: "An account with this email already exists",
          fields: { email: "An account with this email already exists. Log in instead." },
        });
        return;
      }
      console.error("register failed", error);
      res.status(500).json({ error: "Could not create your account" });
    }
  }

  /**
   * POST /login: `{ email, password }`.
   * When this browser is signed in as a Guest, the Guest's Events, Attendees and activity
   * move into the account and the Guest is deleted (`merged: true`).
   */
  async function login(req: Request, res: Response) {
    const result = validateLogin(req.body);
    if (!result.ok) {
      sendFieldErrors(res, result.errors);
      return;
    }

    try {
      const { email, password } = result.value;
      const host = await findRegisteredHostByEmail(db, email);
      const valid = await verifyPassword(password, host?.passwordHash ?? (await getDummyPasswordHash()));
      if (!host || !host.passwordHash || !valid) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const token = cookie.read(req);
      const session = token ? await validateSession(db, token) : null;
      const merged =
        session?.user.accountType === "guest" && (await mergeGuestInto(db, session.user.id, host.id));

      await startFreshSession(req, res, host.id);
      res.status(200).json({ user: toUserResponse(host), merged });
    } catch (error) {
      console.error("login failed", error);
      res.status(500).json({ error: "Could not log in" });
    }
  }

  return { guestLogin, getMe, signOut, register, login };
}
