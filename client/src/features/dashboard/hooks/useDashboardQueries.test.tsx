import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getEventSummary,
  getOngoingEvents,
  getRecentActivities,
  getUpcomingEvents,
} from "../services/dashboardService";
import {
  useDashboardSummary,
  useHappeningNowEvent,
  useRecentActivities,
  useUpcomingEvents,
} from "./useDashboardQueries";
import type {
  EventsResponse,
  EventResponse,
  EventSummaryResponse,
  PaginationMeta,
  RecentActivitiesResponse,
  RecentActivityResponseItem,
} from "../types";

vi.mock("../services/dashboardService", () => ({
  getEventSummary: vi.fn(),
  getOngoingEvents: vi.fn(),
  getUpcomingEvents: vi.fn(),
  getRecentActivities: vi.fn(),
}));

function createEvent(overrides: Partial<EventResponse> = {}): EventResponse {
  return {
    id: "event-1",
    userId: "user-1",
    name: "Design Systems Meetup",
    description: "A meetup about design systems.",
    venue: "Brooklyn Studio",
    eventType: "physical",
    startAt: "2025-05-12T09:00:00",
    endAt: "2025-05-12T13:00:00",
    expectedAttendance: 40,
    ticketPrice: "0",
    currency: "USD",
    registrationLink: null,
    imageUrl: null,
    isCancelled: false,
    status: "ongoing",
    createdAt: "2025-05-01T12:00:00.000Z",
    updatedAt: "2025-05-01T12:00:00.000Z",
    ...overrides,
  };
}

function createActivity(
  overrides: Partial<RecentActivityResponseItem> = {},
): RecentActivityResponseItem {
  return {
    id: "activity-1",
    userId: "user-1",
    eventId: "event-1",
    attendeeId: null,
    actionType: "attendee_checked_in",
    createdAt: "2025-05-12T09:00:00.000Z",
    message: "Priya Nair checked in",
    ...overrides,
  };
}

function pagination(overrides: Partial<PaginationMeta> = {}): PaginationMeta {
  return {
    page: 1,
    limit: 2,
    totalItems: 0,
    totalPages: 0,
    ...overrides,
  };
}

function eventsResponse(events: EventResponse[]): EventsResponse {
  return {
    events,
    pagination: pagination({ totalItems: events.length }),
  };
}

function activitiesResponse(
  activities: RecentActivityResponseItem[],
): RecentActivitiesResponse {
  return {
    activities,
    pagination: pagination({
      limit: 5,
      totalItems: activities.length,
    }),
  };
}

const summaryResponse: EventSummaryResponse = {
  totalEvents: 10,
  ongoingEvents: 2,
  upcomingEvents: 3,
  completedEvents: 5,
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

describe("useDashboardSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the mapped summary", async () => {
    vi.mocked(getEventSummary).mockResolvedValue(summaryResponse);

    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useDashboardSummary("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      totalEvents: 10,
      ongoing: 2,
      upcoming: 3,
      completed: 5,
    });
  });

  it("uses the correct query key", async () => {
    vi.mocked(getEventSummary).mockResolvedValue(summaryResponse);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useDashboardSummary("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(
      queryClient.getQueryData(["dashboard", "summary", "user-1"]),
    ).toEqual(summaryResponse);
  });

  it("remains disabled when userId is null", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useDashboardSummary(null),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(getEventSummary).not.toHaveBeenCalled();
  });
});

describe("useHappeningNowEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the first ongoing event", async () => {
    vi.mocked(getOngoingEvents).mockResolvedValue(
      eventsResponse([
        createEvent({
          id: "ongoing-1",
          name: "Design Systems Meetup",
          status: "ongoing",
        }),
        createEvent({
          id: "ongoing-2",
          name: "Second Ongoing Event",
          status: "ongoing",
        }),
      ]),
    );

    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useHappeningNowEvent("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({
      id: "ongoing-1",
      title: "Design Systems Meetup",
      venue: "Brooklyn Studio",
      status: "ongoing",
    });
  });

  it("returns null when no ongoing events are returned", async () => {
    vi.mocked(getOngoingEvents).mockResolvedValue(eventsResponse([]));

    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useHappeningNowEvent("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toBeNull();
  });

  it("uses the correct query key", async () => {
    const response = eventsResponse([]);
    vi.mocked(getOngoingEvents).mockResolvedValue(response);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useHappeningNowEvent("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(
      queryClient.getQueryData(["dashboard", "happening-now", "user-1"]),
    ).toBe(response);
  });
});

describe("useUpcomingEvents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the mapped event list", async () => {
    vi.mocked(getUpcomingEvents).mockResolvedValue(
      eventsResponse([
        createEvent({
          id: "upcoming-1",
          name: "Community Hack Night",
          status: "upcoming",
        }),
        createEvent({
          id: "upcoming-2",
          name: "Product Launch Party",
          status: "upcoming",
        }),
      ]),
    );

    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useUpcomingEvents("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.map((event) => event.id)).toEqual([
      "upcoming-1",
      "upcoming-2",
    ]);
    expect(result.current.data?.[0].title).toBe("Community Hack Night");
  });

  it("uses the correct query key", async () => {
    const response = eventsResponse([
      createEvent({ id: "upcoming-1", status: "upcoming" }),
    ]);
    vi.mocked(getUpcomingEvents).mockResolvedValue(response);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useUpcomingEvents("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(
      queryClient.getQueryData(["dashboard", "upcoming", "user-1"]),
    ).toBe(response);
  });
});

describe("useRecentActivities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns at most five mapped activities", async () => {
    vi.mocked(getRecentActivities).mockResolvedValue(
      activitiesResponse(
        Array.from({ length: 7 }, (_, index) =>
          createActivity({
            id: `activity-${index + 1}`,
            message: `Activity ${index + 1}`,
          }),
        ),
      ),
    );

    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useRecentActivities("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(5);
    expect(result.current.data?.[0]).toMatchObject({
      id: "activity-1",
      text: "Activity 1",
      type: "checked_in",
    });
  });

  it("uses the correct query key", async () => {
    const response = activitiesResponse([
      createActivity({ id: "activity-1" }),
    ]);
    vi.mocked(getRecentActivities).mockResolvedValue(response);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useRecentActivities("user-1"),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(
      queryClient.getQueryData([
        "dashboard",
        "recent-activities",
        "user-1",
      ]),
    ).toBe(response);
  });
});
