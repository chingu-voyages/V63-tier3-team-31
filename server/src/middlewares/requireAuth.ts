import type { NextFunction, Request, Response } from "express";
import type { Db } from "../db/types.js";
import type { users } from "../db/schema/users.js";
import { validateSession } from "../services/session.service.js";
import { createSessionCookie, type AuthOptions } from "../helper/sessionCookie.js";

export type AuthenticatedHost = typeof users.$inferSelect;

/**
 * Lets a request through only when its httpOnly Session cookie is valid, and puts the
 * signed-in Host on `res.locals.host`. Otherwise answers 401 and stops the request.
 * Re-sends the cookie when the Session's expiry slid, like GET /api/auth/me does.
 */
export function createRequireAuth(db: Db, options: AuthOptions) {
  const cookie = createSessionCookie(options);

  return async function requireAuth(req: Request, res: Response, next: NextFunction) {
    try {
      const token = cookie.read(req);
      const session = token ? await validateSession(db, token) : null;
      if (!token || !session) {
        res.status(401).json({ error: "Not signed in" });
        return;
      }

      if (session.renewed) cookie.set(res, token);
      res.locals.host = session.user;
    } catch (error) {
      console.error("auth check failed", error);
      res.status(500).json({ error: "Could not verify your session" });
      return;
    }
    next();
  };
}

export function requireRegistered(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  const host = res.locals.host as AuthenticatedHost | undefined;
  if (!host) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  if (host.accountType !== "registered") {
    res.status(403).json({ error: "Registered account required" });
    return;
  }
  next();
}

/** The Host that `requireAuth` signed in. Only call this in handlers mounted after it. */
export function getHost(res: Response): AuthenticatedHost {
  return res.locals.host as AuthenticatedHost;
}
