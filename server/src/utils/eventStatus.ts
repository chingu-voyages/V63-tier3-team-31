import { eventStatusEnum } from "../db/schema/events.js";

export type EventStatus = (typeof eventStatusEnum.enumValues)[number];

export function calculateEventStatus(
  event: { status: EventStatus; startAt: Date; endAt: Date },
  now = new Date(),
): EventStatus {
  if (event.status === "cancelled") return "cancelled";
  if (now < event.startAt) return "upcoming";
  if (now < event.endAt) return "ongoing";
  return "completed";
}
