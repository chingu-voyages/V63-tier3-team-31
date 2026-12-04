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
import { createSessionCookie, type AuthOptions } from "../helper/sessionCookie.js";

type UserRow = typeof users.$inferSelect;

function toUserResponse(user: UserRow) {
  return {
    id: user.id,
    accountType: user.accountType,
    name: user.name,
    email: user.email,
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
        const { token } = await createSession(tx, guest.id);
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

  return { guestLogin, getMe, signOut };
}
