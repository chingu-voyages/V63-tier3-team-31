import type { RequestHandler } from "express";
import type { Db } from "../db/types.js";
import {
  createSessionCookie,
  type AuthOptions,
} from "../helper/sessionCookie.js";
import { validateSession } from "../services/session.service.js";

declare global {
  namespace Express {
    interface Locals {
      userId: string;
    }
  }
}

export function createRequireSession(
  db: Db,
  options: AuthOptions,
): RequestHandler {
  const cookie = createSessionCookie(options);

  return async (req, res, next) => {
    try {
      const token = cookie.read(req);
      const session = token ? await validateSession(db, token) : null;

      if (!token || !session) {
        res.status(401).json({ error: "Not signed in" });
        return;
      }

      if (session.renewed) cookie.set(res, token);

      res.locals.userId = session.user.id;
      next();
    } catch (error) {
      console.error("session validation failed", error);
      res.status(500).json({ error: "Could not authenticate request" });
    }
  };
}
