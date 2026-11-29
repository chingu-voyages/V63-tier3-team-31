import type { Request, Response } from "express";
import { SESSION_TTL_MS } from "../services/session.service.js";

export interface AuthOptions {
  /** Production: `__Host-` cookie name and `Secure` flag. */
  secureCookies: boolean;
}

/** Reads, sets and clears the Session cookie with the same name and flags every time. */
export function createSessionCookie(options: AuthOptions) {
  const name = options.secureCookies ? "__Host-session" : "session";
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: options.secureCookies,
    path: "/",
  } as const;

  return {
    read(req: Request): string | undefined {
      const token: unknown = req.cookies?.[name];
      return typeof token === "string" ? token : undefined;
    },
    set(res: Response, token: string) {
      res.cookie(name, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
    },
    clear(res: Response) {
      res.clearCookie(name, cookieOptions);
    },
  };
}
