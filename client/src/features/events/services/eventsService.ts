import { apiFetch } from "@/lib/apiFetch";
import type {
  EventResponse,
  EventsResponse,
  EventSummaryResponse,
} from "../../dashboard/types";

export type EventListStatus = Extract<
  EventResponse["status"],
  "ongoing" | "upcoming"
>;

export interface EventListParams {
  page: number;
  limit: number;
  search?: string;
  status?: EventListStatus;
}

export function getEventSummary(): Promise<EventSummaryResponse> {
  return apiFetch<EventSummaryResponse>("/api/events/summary");
}

export function getEvents(params: EventListParams): Promise<EventsResponse> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  });
  const search = params.search?.trim();

  if (search) query.set("search", search);
  if (params.status) query.set("status", params.status);

  return apiFetch<EventsResponse>(`/api/events?${query.toString()}`);
}

export function getEventById(id: string): Promise<EventResponse> {
  return apiFetch<EventResponse>(`/api/events/${encodeURIComponent(id)}`);
}
