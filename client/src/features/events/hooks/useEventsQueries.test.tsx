import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  EventResponse,
  EventsResponse,
  EventSummaryResponse,
} from "../../dashboard/types";
import {
  getEventById,
  getEventSummary,
  getEvents,
} from "../services/eventsService";
import {
  useEventDetails,
  useEventSummary,
  useEventsList,
} from "./useEventsQueries";

vi.mock("../services/eventsService", () => ({
  getEventById: vi.fn(),
  getEventSummary: vi.fn(),
  getEvents: vi.fn(),
}));

const summaryResponse: EventSummaryResponse = {
  totalEvents: 10,
  ongoingEvents: 2,
  upcomingEvents: 3,
  completedEvents: 5,
};

const eventsResponse: EventsResponse = {
  events: [],
  pagination: {
    page: 2,
    limit: 5,
    totalItems: 6,
    totalPages: 2,
  },
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  }

  return { queryClient, Wrapper };
}

describe("useEventSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the mapped summary", async () => {
    vi.mocked(getEventSummary).mockResolvedValue(summaryResponse);

    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useEventSummary("user-1"), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      totalEvents: 10,
      ongoing: 2,
      upcoming: 3,
      completed: 5,
    });
  });

  it("uses a user-scoped query key", async () => {
    vi.mocked(getEventSummary).mockResolvedValue(summaryResponse);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(() => useEventSummary("user-1"), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(
      queryClient.getQueryData(["events", "summary", "user-1"]),
    ).toEqual(summaryResponse);
  });

  it("does not fetch while there is no authenticated user", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useEventSummary(null), {
      wrapper: Wrapper,
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(getEventSummary).not.toHaveBeenCalled();
  });
});

describe("useEventsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("includes user and normalized list parameters in its query key", async () => {
    vi.mocked(getEvents).mockResolvedValue(eventsResponse);

    const { queryClient, Wrapper } = createWrapper();
    const params = {
      page: 2,
      limit: 5,
      search: "  Main Hall ",
      status: "upcoming" as const,
    };
    const { result } = renderHook(
      () => useEventsList("user-1", params),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getEvents).toHaveBeenCalledWith({
      ...params,
      search: "Main Hall",
    });
    expect(
      queryClient.getQueryData([
        "events",
        "list",
        "user-1",
        { page: 2, limit: 5, search: "Main Hall", status: "upcoming" },
      ]),
    ).toEqual(eventsResponse);
  });

  it("does not fetch while there is no authenticated user", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useEventsList(null, { page: 1, limit: 10 }),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(getEvents).not.toHaveBeenCalled();
  });
});

describe("useEventDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("includes user and event id in its query key", async () => {
    const event: EventResponse = {
      id: "event-1",
      userId: "user-1",
      name: "Meetup",
      description: "Details",
      venue: null,
      eventType: "physical",
      startAt: "2026-12-10T18:00:00.000Z",
      endAt: "2026-12-10T21:00:00.000Z",
      expectedAttendance: 10,
      ticketPrice: "0.00",
      currency: "USD",
      registrationLink: null,
      imageUrl: null,
      status: "upcoming",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    };
    vi.mocked(getEventById).mockResolvedValue(event);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useEventDetails("user-1", "event-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getEventById).toHaveBeenCalledWith("event-1");
    expect(
      queryClient.getQueryData(["events", "detail", "user-1", "event-1"]),
    ).toEqual(event);
  });

  it("does not fetch without a user or event id", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useEventDetails(null, undefined),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(getEventById).not.toHaveBeenCalled();
  });
});
