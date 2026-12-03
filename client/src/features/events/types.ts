import type { EventResponse } from "../dashboard/types";

export type EventStatus = EventResponse["status"];

/** Body of POST /api/events. */
export interface CreateEventPayload {
  name: string;
  venue: string;
  startAt: string;
  endAt: string;
  expectedAttendance: number;
  ticketPrice: string;
  status: EventStatus;
  description: string;
  registrationLink?: string;
  imageUrl: string;
}

export interface CreateEventResponse {
  event: EventResponse;
}

/** Fields the server can name in a 400 response's `fields`. */
export type CreateEventServerField =
  | keyof CreateEventPayload
  | "eventType";

export interface CreateEventErrorBody {
  error: string;
  fields?: Partial<Record<CreateEventServerField, string>>;
}
