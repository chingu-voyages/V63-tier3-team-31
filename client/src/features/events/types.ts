import type { EventResponse } from "../dashboard/types";

export type EventStatus = EventResponse["status"];
export type EventType = "physical" | "virtual";

/** Body of POST /api/events and PUT /api/events/:id. */
export interface CreateEventPayload {
  name: string;
  venue: string | null;
  eventType: EventType;
  startAt: string;
  endAt: string;
  expectedAttendance: number;
  ticketPrice: string;
  description: string;
  registrationLink?: string;
  /** Optional; null clears the image. */
  imageUrl: string | null;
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
