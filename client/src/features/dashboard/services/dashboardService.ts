import { apiFetch } from "@/lib/apiFetch";
import type {
  EventsResponse,
  EventSummaryResponse,
  RecentActivitiesResponse,
} from "../types";

const DASHBOARD_API_BASE = "/api";

export function getEventSummary(): Promise<EventSummaryResponse> {
  return apiFetch<EventSummaryResponse>(
    `${DASHBOARD_API_BASE}/events/summary`,
  );
}

export function getOngoingEvents(): Promise<EventsResponse> {
  return apiFetch<EventsResponse>(
    `${DASHBOARD_API_BASE}/events?status=ongoing`,
  );
}

export function getUpcomingEvents(): Promise<EventsResponse> {
  return apiFetch<EventsResponse>(
    `${DASHBOARD_API_BASE}/events?page=1&limit=2&status=upcoming`,
  );
}

export function getRecentActivities(): Promise<RecentActivitiesResponse> {
  return apiFetch<RecentActivitiesResponse>(
    `${DASHBOARD_API_BASE}/recent-activities`,
  );
}
