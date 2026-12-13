import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../db/types.js";
import { and, desc, eq, gt, isNull, ne } from "drizzle-orm";
import { sessions } from "../db/schema/sessions.js";
import { users } from "../db/schema/users.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = 7 * DAY_MS;
/** Renew at most about once a day: only when less than this much time is left. */
const RENEW_WHEN_REMAINING_BELOW_MS = SESSION_TTL_MS - DAY_MS;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const USER_AGENT_MAX_LENGTH = 512;

/** Starts a Session for a Host. Returns the raw token — only its hash is stored. */
export async function createSession(db: Db, userId: string, userAgent?: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    userAgent: userAgent?.slice(0, USER_AGENT_MAX_LENGTH) || null,
  });

  return { token, expiresAt };
}

/**
 * Finds the Host behind a token, if its Session is still valid (unexpired, not revoked).
 * Using a Session slides its expiry to 7 days from now, so it only ends after 7 days of
 * inactivity. `renewed: true` tells the caller to re-send the cookie with a fresh Max-Age.
 */
export async function validateSession(db: Db, token: string) {
  const now = Date.now();

  const [row] = await db
    .select({ sessionId: sessions.id, expiresAt: sessions.expiresAt, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date(now)),
        isNull(sessions.revokedAt),
      ),
    )
    .limit(1);

  if (!row) return null;

  if (row.expiresAt.getTime() - now >= RENEW_WHEN_REMAINING_BELOW_MS) {
    return { user: row.user, renewed: false };
  }

  await db
    .update(sessions)
    .set({ expiresAt: new Date(now + SESSION_TTL_MS) })
    .where(eq(sessions.id, row.sessionId));

  return { user: row.user, renewed: true };
}

/** Ends the Session behind a token, if it is still active. Ending an already-ended Session is a no-op. */
export async function revokeSession(db: Db, token: string) {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt)));
}

/** The Host a token's Session belongs to, whatever state that Session is in (expired, revoked or active). */
export async function findSessionHost(db: Db, token: string) {
  const [row] = await db
    .select({ id: users.id, accountType: users.accountType })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, hashToken(token)))
    .limit(1);

  return row ?? null;
}

/** Ends every active Session of a Host except the one behind `keepToken`. */
export async function revokeOtherSessions(db: Db, userId: string, keepToken: string) {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.userId, userId),
        ne(sessions.tokenHash, hashToken(keepToken)),
        isNull(sessions.revokedAt),
      ),
    );
}

/**
 * A Host's active Sessions, the one behind `currentToken` first, then most recently used.
 * Using a Session slides its expiry (at most daily), so the last activity is about
 * `expiresAt - SESSION_TTL_MS`, accurate to within a day.
 */
export async function listActiveSessions(db: Db, userId: string, currentToken: string) {
  const currentHash = hashToken(currentToken);
  const rows = await db
    .select({
      id: sessions.id,
      tokenHash: sessions.tokenHash,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date()), isNull(sessions.revokedAt)))
    .orderBy(desc(sessions.expiresAt));

  return rows
    .map(({ tokenHash, expiresAt, ...row }) => ({
      ...row,
      current: tokenHash === currentHash,
      lastActiveAt: new Date(expiresAt.getTime() - SESSION_TTL_MS),
    }))
    .sort((a, b) => Number(b.current) - Number(a.current));
}

/**
 * Ends one of a Host's other Sessions. Returns "revoked", "current" (refused: that is the
 * caller's own Session) or "not-found" (no such active Session for this Host).
 */
export async function revokeHostSession(db: Db, userId: string, sessionId: string, currentToken: string) {
  const [row] = await db
    .select({ tokenHash: sessions.tokenHash })
    .from(sessions)
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .limit(1);
  if (!row) return "not-found" as const;
  if (row.tokenHash === hashToken(currentToken)) return "current" as const;

  await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sessionId));
  return "revoked" as const;
}
