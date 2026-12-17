import { apiFetch } from "@/lib/apiFetch";
import type {
  CreateAttendeeInput,
  EditAttendeeInput,
  AttendeeSuggestion,
  EventAttendeesResponse,
  EventAttendee,
  EventDetailsResponse,
  EventAnalyticsReport,
} from "../types";
import type { CreateEventPayload, CreateEventResponse } from "../../types";

export function createEventAttendee(
  id: string,
  input: CreateAttendeeInput,
): Promise<{ attendee: EventAttendee }> {
  return apiFetch<{ attendee: EventAttendee }>(
    `/api/events/${encodeURIComponent(id)}/attendees`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export function editEventAttendee(
  eventId: string,
  attendeeId: string,
  input: EditAttendeeInput,
): Promise<{ message: string; attendee: EventAttendee }> {
  return apiFetch<{ message: string; attendee: EventAttendee }>(
    `/api/events/${encodeURIComponent(eventId)}/attendees/${encodeURIComponent(attendeeId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export const updateEventAttendee = editEventAttendee;

export function checkInEventAttendee(
  eventId: string,
  attendeeId: string,
): Promise<{ attendee: EventAttendee }> {
  return apiFetch<{ attendee: EventAttendee }>(
    `/api/events/${encodeURIComponent(eventId)}/attendees/${encodeURIComponent(attendeeId)}/check-in`,
    { method: "POST" },
  );
}

export function undoCheckInEventAttendee(
  eventId: string,
  attendeeId: string,
): Promise<{ message: string; attendee: EventAttendee }> {
  return apiFetch<{ message: string; attendee: EventAttendee }>(
    `/api/events/${encodeURIComponent(eventId)}/attendees/${encodeURIComponent(attendeeId)}/check-in`,
    { method: "DELETE" },
  );
}

export function deleteEvent(id: string): Promise<void> {
  return apiFetch<void>(`/api/events/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function cancelEvent(id: string): Promise<CreateEventResponse> {
  return apiFetch<CreateEventResponse>(
    `/api/events/${encodeURIComponent(id)}/cancel`,
    { method: "PATCH" },
  );
}

export function updateEvent(
  id: string,
  payload: CreateEventPayload,
): Promise<CreateEventResponse> {
  return apiFetch<CreateEventResponse>(`/api/events/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getEventById(id: string): Promise<EventDetailsResponse> {
  return apiFetch<EventDetailsResponse>(`/api/events/${encodeURIComponent(id)}`);
}

export function generateEventAnalytics(
  id: string,
): Promise<{ report: EventAnalyticsReport }> {
  return apiFetch<{ report: EventAnalyticsReport }>(
    `/api/events/${encodeURIComponent(id)}/analytics/generate`,
    { method: "POST" },
  );
}

export function getEventAnalytics(
  id: string,
): Promise<{ report: EventAnalyticsReport }> {
  return apiFetch<{ report: EventAnalyticsReport }>(
    `/api/events/${encodeURIComponent(id)}/analytics/report`,
  );
}

export function getEventAttendees(
  id: string,
  page = 1,
  limit = 6,
  attendeeId?: string | null,
): Promise<EventAttendeesResponse> {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (attendeeId) query.set("attendeeId", attendeeId);

  return apiFetch<EventAttendeesResponse>(
    `/api/events/${encodeURIComponent(id)}/attendees?${query.toString()}`,
  );
}

export function searchEventAttendeeNames(
  id: string,
  searchTerm: string,
): Promise<{ suggestions: AttendeeSuggestion[] }> {
  const query = new URLSearchParams({ q: searchTerm.trim() });

  return apiFetch<{ suggestions: AttendeeSuggestion[] }>(
    `/api/events/${encodeURIComponent(id)}/attendees/search?${query.toString()}`,
  );
}
