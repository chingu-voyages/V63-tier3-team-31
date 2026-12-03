import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import { apiFetch } from "@/lib/apiFetch";
import {
  getEventSummary,
  getOngoingEvents,
  getRecentActivities,
  getUpcomingEvents,
} from "./dashboardService";
import type {
  EventsResponse,
  EventSummaryResponse,
  RecentActivitiesResponse,
} from "../types";

vi.mock("@/lib/apiFetch", () => ({
  apiFetch: vi.fn(),
}));

const mockedApiFetch = apiFetch as unknown as Mock;

const summaryResponse: EventSummaryResponse = {
  totalEvents: 5,
  ongoingEvents: 1,
  upcomingEvents: 2,
  completedEvents: 2,
};

const eventsResponse: EventsResponse = {
  events: [],
  pagination: {
    page: 1,
    limit: 2,
    totalItems: 0,
    totalPages: 0,
  },
};

const activitiesResponse: RecentActivitiesResponse = {
  activities: [],
  pagination: {
    page: 1,
    limit: 5,
    totalItems: 0,
    totalPages: 0,
  },
};

describe("dashboardService", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("getEventSummary requests /api/events/summary", async () => {
    mockedApiFetch.mockResolvedValue(summaryResponse);

    await getEventSummary();

    expect(mockedApiFetch).toHaveBeenCalledWith("/api/events/summary");
  });

  it("getOngoingEvents requests /api/events?status=ongoing", async () => {
    mockedApiFetch.mockResolvedValue(eventsResponse);

    await getOngoingEvents();

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events?status=ongoing",
    );
  });

  it("getUpcomingEvents requests /api/events?page=1&limit=2&status=upcoming", async () => {
    mockedApiFetch.mockResolvedValue(eventsResponse);

    await getUpcomingEvents();

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events?page=1&limit=2&status=upcoming",
    );
  });

  it("getRecentActivities requests /api/recent-activities", async () => {
    mockedApiFetch.mockResolvedValue(activitiesResponse);

    await getRecentActivities();

    expect(mockedApiFetch).toHaveBeenCalledWith("/api/recent-activities");
  });

  it("passes the apiFetch response through to the caller unchanged", async () => {
    mockedApiFetch.mockResolvedValue(summaryResponse);

    const result = await getEventSummary();

    expect(result).toBe(summaryResponse);
  });
});
