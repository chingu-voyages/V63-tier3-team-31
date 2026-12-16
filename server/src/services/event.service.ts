import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  count,
  eq,
  getTableColumns,
  ilike,
  or,
  sql,
} from "drizzle-orm";
import type { Db } from "../db/types.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { eventStatusAt } from "../helper/eventStatus.js";
import type { NewAttendeeInput } from "../validators/createAttendee.validator.js";
import type { EditAttendeeInput } from "../validators/editAttendee.validator.js";
import type { NewEventInput } from "../validators/createEvent.validator.js";

export async function getEventSummary(db: Db, userId: string, now: Date) {
  const status = eventStatusAt(now);

  const [summary] = await db
    .select({
      totalEvents: count(),
      ongoingEvents:
        sql<number>`count(*) filter (where ${status} = 'ongoing')`.mapWith(
          Number,
        ),
      upcomingEvents:
        sql<number>`count(*) filter (where ${status} = 'upcoming')`.mapWith(
          Number,
        ),
      completedEvents:
        sql<number>`count(*) filter (where ${status} = 'completed')`.mapWith(
          Number,
        ),
    })
    .from(events)
    .where(eq(events.userId, userId));

  return summary;
}

export interface EventListOptions {
  page: number;
  limit: number;
  status?: "ongoing" | "upcoming";
  search?: string;
}

export async function getEventsForUser(
  db: Db,
  userId: string,
  options: EventListOptions,
  now = new Date(),
) {
  const status = eventStatusAt(now);
  const statusPriority = sql<number>`case
    when ${status} = 'ongoing' then 1
    when ${status} = 'upcoming' then 2
    when ${status} = 'completed' then 3
    else 4
  end`;
  const where = and(
    eq(events.userId, userId),
    options.status ? eq(status, options.status) : undefined,
    options.search
      ? or(
          ilike(events.name, `%${options.search}%`),
          ilike(events.venue, `%${options.search}%`),
        )
      : undefined,
  );
  const offset = (options.page - 1) * options.limit;

  const [countResult] = await db
    .select({ totalItems: count() })
    .from(events)
    .where(where);

  const eventList = await db
    .select({
      ...getTableColumns(events),
      status,
    })
    .from(events)
    .where(where)
    .orderBy(asc(statusPriority), asc(events.startAt), asc(events.id))
    .limit(options.limit)
    .offset(offset);

  return {
    events: eventList,
    pagination: {
      page: options.page,
      limit: options.limit,
      totalItems: countResult.totalItems,
      totalPages: Math.ceil(countResult.totalItems / options.limit),
    },
  };
}

export async function loadEventDetails(db: Db, userId: string, eventId: string) {
  const [event] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.userId, userId)))
    .limit(1);

  if (!event) return null;

  const [attendeeCounts] = await db
    .select({
      registeredAttendeeCount: count(),
      confirmedCheckInCount: sql<number>`
        count(*) filter (where ${attendees.checkedIn} = true)
      `.mapWith(Number),
    })
    .from(attendees)
    .where(eq(attendees.eventId, eventId));

  return { event, attendeeCounts };
}

function normalizeAttendeeName(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export async function searchEventAttendeeNames(
  db: Db,
  userId: string,
  eventId: string,
  searchTerm: string,
) {
  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.userId, userId)))
    .limit(1);

  if (!event) return null;

  const attendeeNames = await db
    .select({ id: attendees.id, name: attendees.name })
    .from(attendees)
    .where(eq(attendees.eventId, eventId));
  const normalizedTerm = normalizeAttendeeName(searchTerm);

  return attendeeNames
    .filter((attendee) =>
      normalizeAttendeeName(attendee.name).includes(normalizedTerm),
    )
    .sort((first, second) => first.name.localeCompare(second.name));
}

export async function loadEventAttendees(
  db: Db,
  userId: string,
  eventId: string,
  limit: number,
  offset: number,
  attendeeId?: string,
) {
  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.userId, userId)))
    .limit(1);

  if (!event) return null;

  const where = attendeeId
    ? and(eq(attendees.eventId, eventId), eq(attendees.id, attendeeId))
    : eq(attendees.eventId, eventId);
  const [countResult] = await db
    .select({ totalItems: count() })
    .from(attendees)
    .where(where);

  const attendeeList = await db
    .select()
    .from(attendees)
    .where(where)
    .orderBy(asc(attendees.registeredAt), asc(attendees.id))
    .limit(limit)
    .offset(offset);

  return { attendees: attendeeList, totalItems: countResult.totalItems };
}

export type CreateAttendeeResult =
  | { kind: "event_not_found" }
  | { kind: "duplicate" }
  | { kind: "created"; attendee: typeof attendees.$inferSelect };

const attendeeDuplicateConstraints = new Set([
  "attendees_event_normalized_name_idx",
  "attendees_event_normalized_email_idx",
]);

function isDuplicateAttendeeConstraint(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const dbError = error as { code?: unknown; constraint?: unknown };
  return (
    dbError.code === "23505" &&
    typeof dbError.constraint === "string" &&
    attendeeDuplicateConstraints.has(dbError.constraint)
  );
}

export async function createAttendee(
  db: Db,
  userId: string,
  eventId: string,
  input: NewAttendeeInput,
): Promise<CreateAttendeeResult> {
  try {
    return await db.transaction(async (tx) => {
      const [event] = await tx
        .select({ id: events.id, name: events.name })
        .from(events)
        .where(and(eq(events.id, eventId), eq(events.userId, userId)))
        .limit(1);

      if (!event) return { kind: "event_not_found" };

      const [duplicate] = await tx
        .select({ id: attendees.id })
        .from(attendees)
        .where(
          and(
            eq(attendees.eventId, eventId),
            or(
              sql`lower(btrim(${attendees.name})) = ${input.name.toLowerCase()}`,
              sql`lower(btrim(${attendees.email})) = ${input.email}`,
            ),
          ),
        )
        .limit(1);

      if (duplicate) return { kind: "duplicate" };

      const [attendee] = await tx
        .insert(attendees)
        .values({
          eventId,
          name: input.name,
          email: input.email,
          promotionalSource: input.promotionalSource,
          registrationId: `REG-${randomUUID()}`,
        })
        .returning();

      await tx.insert(activityLogs).values({
        userId,
        eventId,
        attendeeId: attendee.id,
        actionType: "attendee_added",
        message: `${attendee.name} was added to ${event.name}.`,
      });

      return { kind: "created", attendee };
    });
  } catch (error) {
    if (isDuplicateAttendeeConstraint(error)) return { kind: "duplicate" };
    throw error;
  }
}

export type EditAttendeeResult =
  | { kind: "event_not_found" }
  | { kind: "attendee_not_found" }
  | { kind: "duplicate" }
  | { kind: "updated"; attendee: typeof attendees.$inferSelect };

export async function editAttendee(
  db: Db,
  userId: string,
  eventId: string,
  attendeeId: string,
  input: EditAttendeeInput,
): Promise<EditAttendeeResult> {
  try {
    return await db.transaction(async (tx) => {
      const [event] = await tx
        .select({ id: events.id, name: events.name })
        .from(events)
        .where(and(eq(events.id, eventId), eq(events.userId, userId)))
        .limit(1);

      if (!event) return { kind: "event_not_found" };

      const [existingAttendee] = await tx
        .select({ id: attendees.id })
        .from(attendees)
        .where(
          and(
            eq(attendees.id, attendeeId),
            eq(attendees.eventId, eventId),
          ),
        )
        .limit(1);

      if (!existingAttendee) return { kind: "attendee_not_found" };

      const [attendee] = await tx
        .update(attendees)
        .set({
          name: input.name,
          email: input.email,
          promotionalSource: input.promotionalSource,
        })
        .where(
          and(
            eq(attendees.id, attendeeId),
            eq(attendees.eventId, eventId),
          ),
        )
        .returning();

      if (!attendee) return { kind: "attendee_not_found" };

      await tx.insert(activityLogs).values({
        userId,
        eventId,
        attendeeId,
        actionType: "attendee_edited",
        message: `${attendee.name}'s information was edited for ${event.name}.`,
      });

      return { kind: "updated", attendee };
    });
  } catch (error) {
    if (isDuplicateAttendeeConstraint(error)) return { kind: "duplicate" };
    throw error;
  }
}

export type CheckInAttendeeResult =
  | { kind: "event_not_found" }
  | { kind: "attendee_not_found" }
  | {
      kind: "checked_in" | "already_checked_in";
      attendee: typeof attendees.$inferSelect;
    };

export async function checkInAttendee(
  db: Db,
  userId: string,
  eventId: string,
  attendeeId: string,
): Promise<CheckInAttendeeResult> {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .select({ id: events.id, name: events.name })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);

    if (!event) return { kind: "event_not_found" };

    const [attendee] = await tx
      .update(attendees)
      .set({ checkedIn: true, checkedInAt: new Date() })
      .where(
        and(
          eq(attendees.id, attendeeId),
          eq(attendees.eventId, eventId),
          eq(attendees.checkedIn, false),
        ),
      )
      .returning();

    if (attendee) {
      await tx.insert(activityLogs).values({
        userId,
        eventId,
        attendeeId,
        actionType: "attendee_checked_in",
        message: `${attendee.name} checked in to ${event.name}.`,
      });
      return { kind: "checked_in", attendee };
    }

    const [existingAttendee] = await tx
      .select()
      .from(attendees)
      .where(
        and(
          eq(attendees.id, attendeeId),
          eq(attendees.eventId, eventId),
        ),
      )
      .limit(1);

    if (!existingAttendee) return { kind: "attendee_not_found" };
    return { kind: "already_checked_in", attendee: existingAttendee };
  });
}

export type UndoCheckInAttendeeResult =
  | { kind: "event_not_found" }
  | { kind: "attendee_not_found" }
  | { kind: "already_not_checked_in" }
  | { kind: "undone"; attendee: typeof attendees.$inferSelect };

export async function undoCheckInAttendee(
  db: Db,
  userId: string,
  eventId: string,
  attendeeId: string,
): Promise<UndoCheckInAttendeeResult> {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .select({ id: events.id, name: events.name })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);

    if (!event) return { kind: "event_not_found" };

    const [attendee] = await tx
      .update(attendees)
      .set({ checkedIn: false, checkedInAt: null })
      .where(
        and(
          eq(attendees.id, attendeeId),
          eq(attendees.eventId, eventId),
          eq(attendees.checkedIn, true),
        ),
      )
      .returning();

    if (!attendee) {
      const [existingAttendee] = await tx
        .select({ id: attendees.id })
        .from(attendees)
        .where(
          and(eq(attendees.id, attendeeId), eq(attendees.eventId, eventId)),
        )
        .limit(1);

      return existingAttendee
        ? { kind: "already_not_checked_in" }
        : { kind: "attendee_not_found" };
    }

    await tx.insert(activityLogs).values({
      userId,
      eventId,
      attendeeId,
      actionType: "attendee_check_in_undone",
      message: `${attendee.name}'s check-in to ${event.name} was undone.`,
    });

    return { kind: "undone", attendee };
  });
}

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

/** Updates a Host-owned Event and records the edit atomically. */
export async function updateEvent(
  db: Db,
  userId: string,
  eventId: string,
  input: NewEventInput,
) {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .update(events)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .returning();

    if (!event) return null;

    await tx.insert(activityLogs).values({
      userId,
      eventId,
      actionType: "event_edited",
      message: `Updated event "${event.name}"`,
    });

    return event;
  });
}

export type CancelEventResult =
  | { kind: "event_not_found" }
  | { kind: "already_completed" }
  | { kind: "cancelled" | "already_cancelled"; event: typeof events.$inferSelect };

/**
 * Cancels one of a Host's Events and records it in their recent activity, in one
 * transaction. Cancelling an already-cancelled Event changes nothing; an Event that
 * has already ended cannot be cancelled.
 */
export async function cancelEvent(
  db: Db,
  userId: string,
  eventId: string,
  now = new Date(),
): Promise<CancelEventResult> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);

    if (!existing) return { kind: "event_not_found" };
    if (existing.isCancelled) return { kind: "already_cancelled", event: existing };
    if (existing.endAt <= now) return { kind: "already_completed" };

    const [event] = await tx
      .update(events)
      .set({ isCancelled: true, updatedAt: now })
      .where(eq(events.id, eventId))
      .returning();

    await tx.insert(activityLogs).values({
      userId,
      eventId,
      actionType: "event_status_changed",
      message: `Cancelled event "${event.name}"`,
    });

    return { kind: "cancelled", event };
  });
}

/**
 * Deletes one of a Host's Events and records its removal atomically. Its Attendees go with
 * it (cascade), while existing activity log entries stay with their eventId cleared.
 * Returns false when the Host has no such Event.
 */
export async function deleteEvent(db: Db, userId: string, eventId: string) {
  return db.transaction(async (tx) => {
    const [deletedEvent] = await tx
      .delete(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .returning({ name: events.name });

    if (!deletedEvent) return false;

    await tx.insert(activityLogs).values({
      userId,
      actionType: "event_removed",
      message: `Deleted event "${deletedEvent.name}"`,
    });

    return true;
  });
}
