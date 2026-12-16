import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/types.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { sessions } from "../db/schema/sessions.js";
import { users } from "../db/schema/users.js";
import { createSession } from "./session.service.js";

export async function createGuestWithSession(db: Db, userAgent?: string) {
  return db.transaction(async (tx) => {
    const [guest] = await tx
      .insert(users)
      .values({ accountType: "guest" })
      .returning();
    const { token } = await createSession(tx, guest.id, userAgent);

    return { guest, token };
  });
}

/**
 * Permanently deletes a Guest and everything they own: activity logs, Attendees, Events,
 * Sessions and the Guest themselves, in one transaction.
 *
 * The foreign keys cascade too, but deleting explicitly keeps this correct even if a
 * cascade rule changes. Returns false, deleting nothing, when the Host is not a Guest
 * (e.g. they Upgraded in the meantime) — a Registered Host's data is never deleted here.
 */
export async function deleteGuest(db: Db, userId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [guest] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.accountType, "guest")))
      .for("update");
    if (!guest) return false;

    const guestEvents = tx.select({ id: events.id }).from(events).where(eq(events.userId, userId));

    await tx.delete(activityLogs).where(eq(activityLogs.userId, userId));
    await tx.delete(attendees).where(inArray(attendees.eventId, guestEvents));
    await tx.delete(events).where(eq(events.userId, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(users).where(eq(users.id, userId));

    return true;
  });
}
