import { and, eq } from "drizzle-orm";
import type { Db } from "../db/types.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { events } from "../db/schema/events.js";
import { sessions } from "../db/schema/sessions.js";
import { users } from "../db/schema/users.js";
import type { SignUpInput } from "../validators/auth.validator.js";
import { hashPassword } from "./password.service.js";

type UserRow = typeof users.$inferSelect;

/** Thrown when an email already belongs to a Registered Host. */
export class EmailTakenError extends Error {
  constructor() {
    super("Email already registered");
    this.name = "EmailTakenError";
  }
}

const UNIQUE_VIOLATION = "23505";

/** node-postgres and PGlite put the SQLSTATE on the error; Drizzle wraps it in `cause`. */
function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === UNIQUE_VIOLATION) return true;
  }
  return false;
}

async function assertEmailFree(db: Db, email: string) {
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (taken) throw new EmailTakenError();
}

/** Runs a write, turning a race on the unique email index into an EmailTakenError. */
async function withEmailGuard<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) throw new EmailTakenError();
    throw error;
  }
}

/** Creates a brand-new Registered Host. */
export async function createRegisteredHost(db: Db, input: SignUpInput): Promise<UserRow> {
  await assertEmailFree(db, input.email);
  const passwordHash = await hashPassword(input.password);

  return withEmailGuard(async () => {
    const [host] = await db
      .insert(users)
      .values({ accountType: "registered", email: input.email, name: input.name, passwordHash })
      .returning();
    return host;
  });
}

/**
 * Upgrade: turns a Guest into a Registered Host in place. The Host keeps the same id,
 * so every Event, Attendee and activity entry they own stays theirs without being copied.
 * Returns null, changing nothing, when the Host is no longer a Guest.
 */
export async function upgradeGuest(db: Db, guestId: string, input: SignUpInput): Promise<UserRow | null> {
  await assertEmailFree(db, input.email);
  const passwordHash = await hashPassword(input.password);

  return withEmailGuard(async () => {
    const [host] = await db
      .update(users)
      .set({ accountType: "registered", email: input.email, name: input.name, passwordHash })
      .where(and(eq(users.id, guestId), eq(users.accountType, "guest")))
      .returning();
    return host ?? null;
  });
}

/** The Registered Host with this (normalized) email, if any. */
export async function findRegisteredHostByEmail(db: Db, email: string): Promise<UserRow | null> {
  const [host] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, email), eq(users.accountType, "registered")))
    .limit(1);
  return host ?? null;
}

/**
 * A Guest logging into an existing account: moves the Guest's Events (and with them their
 * Attendees) and activity log onto the Registered Host, then deletes the now-empty Guest
 * and their Sessions — all in one transaction. Does nothing when `guestId` is not a Guest.
 */
export async function mergeGuestInto(db: Db, guestId: string, hostId: string): Promise<boolean> {
  if (guestId === hostId) return false;

  return db.transaction(async (tx) => {
    const [guest] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, guestId), eq(users.accountType, "guest")))
      .for("update");
    if (!guest) return false;

    await tx.update(events).set({ userId: hostId }).where(eq(events.userId, guestId));
    await tx.update(activityLogs).set({ userId: hostId }).where(eq(activityLogs.userId, guestId));
    await tx.delete(sessions).where(eq(sessions.userId, guestId));
    await tx.delete(users).where(eq(users.id, guestId));
    return true;
  });
}
