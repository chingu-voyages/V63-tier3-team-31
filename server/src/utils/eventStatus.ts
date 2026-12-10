import type { EventStatus } from "../helper/eventStatus.js";

export type { EventStatus };

/** An Event's status at `now`: cancelled if the Host cancelled it, otherwise from its dates. */
export function calculateEventStatus(
  event: { isCancelled: boolean; startAt: Date; endAt: Date },
  now = new Date(),
): EventStatus {
  if (event.isCancelled) return "cancelled";
  if (now < event.startAt) return "upcoming";
  if (now < event.endAt) return "ongoing";
  return "completed";
}

/** Adds the derived `status` to an Event before it is sent to the client. */
export function withEventStatus<
  T extends { isCancelled: boolean; startAt: Date; endAt: Date },
>(event: T, now = new Date()) {
  return { ...event, status: calculateEventStatus(event, now) };
}
