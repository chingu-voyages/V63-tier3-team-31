import { and, eq } from "drizzle-orm";
import type { Db } from "../db/types.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { events } from "../db/schema/events.js";
import type { NewEventInput } from "../validators/createEvent.validator.js";

/** Creates a Host's Event and records it in their recent activity, in one transaction. */
export async function createEvent(db: Db, userId: string, input: NewEventInput) {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .insert(events)
      .values({ ...input, userId })
      .returning();

    await tx.insert(activityLogs).values({
      userId,
      eventId: event.id,
      actionType: "event_created",
      message: `Created event "${event.name}"`,
    });

    return event;
  });
}

/**
 * Deletes one of a Host's Events. Its Attendees go with it (cascade); its activity log
 * entries stay, with their eventId cleared. Returns false when the Host has no such Event.
 */
export async function deleteEvent(db: Db, userId: string, eventId: string) {
  const deleted = await db
    .delete(events)
    .where(and(eq(events.id, eventId), eq(events.userId, userId)))
    .returning({ id: events.id });
  return deleted.length > 0;
}
