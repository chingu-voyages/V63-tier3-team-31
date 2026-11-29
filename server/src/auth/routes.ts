import { Router, type Request, type Response } from "express";
import type { Db } from "../db/types.js";
import { users } from "../db/schema/users.js";
import { createSession, revokeSession, SESSION_TTL_MS, validateSession } from "./session.js";

export interface AuthOptions {
  /** Production: `__Host-` cookie name and `Secure` flag. */
  secureCookies: boolean;
}

type UserRow = typeof users.$inferSelect;

function toUserResponse(user: UserRow) {
  return {
    id: user.id,
    accountType: user.accountType,
    name: user.name,
    email: user.email,
  };
}

export function createAuthRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const cookieName = options.secureCookies ? "__Host-session" : "session";

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: options.secureCookies,
    path: "/",
  } as const;

  function setSessionCookie(res: Response, token: string) {
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
  }

  function sessionToken(req: Request): string | undefined {
    const token: unknown = req.cookies?.[cookieName];
    return typeof token === "string" ? token : undefined;
  }

  router.post("/guest-login", async (req, res) => {
    try {
      const existingToken = sessionToken(req);
      if (existingToken) {
        const session = await validateSession(db, existingToken);
        if (session) {
          if (session.renewed) setSessionCookie(res, existingToken);
          res.status(200).json({ user: toUserResponse(session.user) });
          return;
        }
      }

      const { guest, token } = await db.transaction(async (tx) => {
        const [guest] = await tx.insert(users).values({ accountType: "guest" }).returning();
        const { token } = await createSession(tx, guest.id);
        return { guest, token };
      });

      setSessionCookie(res, token);
      res.status(201).json({ user: toUserResponse(guest) });
    } catch (error) {
      console.error("guest-login failed", error);
      res.status(500).json({ error: "Could not start guest session" });
    }
  });

  /** The signed-in Host, or 401 when the browser has no valid Session. */
  router.get("/me", async (req, res) => {
    try {
      const token = sessionToken(req);
      const session = token ? await validateSession(db, token) : null;
      if (!session) {
        res.status(401).json({ error: "Not signed in" });
        return;
      }

      if (session.renewed) setSessionCookie(res, token!);
      res.status(200).json({ user: toUserResponse(session.user) });
    } catch (error) {
      console.error("get me failed", error);
      res.status(500).json({ error: "Could not load the current Host" });
    }
  });

  /** Signs out: ends this browser's Session and clears its cookie. Idempotent. */
  router.delete("/me", async (req, res) => {
    try {
      const token = sessionToken(req);
      if (token) await revokeSession(db, token);
      res.clearCookie(cookieName, cookieOptions);
      res.status(204).end();
    } catch (error) {
      console.error("sign-out failed", error);
      res.status(500).json({ error: "Could not sign out" });
    }
  });

  return router;
}
