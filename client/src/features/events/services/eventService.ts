import { apiFetch } from "@/lib/apiFetch";
import type { CreateEventPayload, CreateEventResponse } from "../types";

export function createEvent(payload: CreateEventPayload): Promise<CreateEventResponse> {
  return apiFetch<CreateEventResponse>("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteEvent(id: string): Promise<void> {
  return apiFetch<void>(`/api/events/${encodeURIComponent(id)}`, { method: "DELETE" });
}
