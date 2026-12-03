import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import { apiFetch } from "@/lib/apiFetch";
import type {
  EventsResponse,
  EventSummaryResponse,
} from "../../dashboard/types";
import { getEventById, getEventSummary, getEvents } from "./eventsService";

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
    limit: 10,
    totalItems: 0,
    totalPages: 0,
  },
};

describe("eventsService", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("requests the event summary", async () => {
    mockedApiFetch.mockResolvedValue(summaryResponse);

    const result = await getEventSummary();

    expect(mockedApiFetch).toHaveBeenCalledWith("/api/events/summary");
    expect(result).toBe(summaryResponse);
  });

  it("requests events with pagination, trimmed search, and status", async () => {
    mockedApiFetch.mockResolvedValue(eventsResponse);

    await getEvents({
      page: 2,
      limit: 5,
      search: "  Main Hall ",
      status: "upcoming",
    });

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events?page=2&limit=5&search=Main+Hall&status=upcoming",
    );
  });

  it("omits empty search and absent status", async () => {
    mockedApiFetch.mockResolvedValue(eventsResponse);

    await getEvents({ page: 1, limit: 10, search: "  " });

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events?page=1&limit=10",
    );
  });

  it("requests an event detail by encoded id", async () => {
    mockedApiFetch.mockResolvedValue({});

    await getEventById("event/with spaces");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces",
    );
  });
});
