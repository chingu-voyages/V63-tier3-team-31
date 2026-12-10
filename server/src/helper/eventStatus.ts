import { sql } from "drizzle-orm";

import { events } from "../db/schema/events.js";

export const EVENT_STATUSES = [
  "upcoming",
  "ongoing",
  "completed",
  "cancelled",
] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

export function isEventStatus(value: unknown): value is EventStatus {
  return (
    typeof value === "string" &&
    (EVENT_STATUSES as readonly string[]).includes(value)
  );
}

/** SQL expression for an Event's status at `now`, for filtering, counting and sorting. */
export function eventStatusAt(now: Date) {
  return sql<EventStatus>`case
    when ${events.isCancelled} then 'cancelled'
    when ${now} < ${events.startAt} then 'upcoming'
    when ${now} < ${events.endAt} then 'ongoing'
    else 'completed'
  end`;
}
