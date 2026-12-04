import { apiFetch } from "@/lib/apiFetch";
import type { EventAttendeesResponse, EventDetailsResponse } from "../types";

export function deleteEvent(id: string): Promise<void> {
  return apiFetch<void>(`/api/events/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function getEventById(id: string): Promise<EventDetailsResponse> {
  return apiFetch<EventDetailsResponse>(`/api/events/${encodeURIComponent(id)}`);
}

export function getEventAttendees(
  id: string,
  page = 1,
  limit = 6,
): Promise<EventAttendeesResponse> {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiFetch<EventAttendeesResponse>(
    `/api/events/${encodeURIComponent(id)}/attendees?${query.toString()}`,
  );
}
