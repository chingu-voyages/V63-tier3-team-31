import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EventAttendeesResponse, EventDetailsResponse } from "../types";
import {
  getEventAttendees,
  getEventById,
} from "../services/eventDetailsService";
import { useEventAttendees, useEventDetails } from "./useEventDetailsQueries";

vi.mock("../services/eventDetailsService", () => ({
  getEventAttendees: vi.fn(),
  getEventById: vi.fn(),
}));

const event: EventDetailsResponse = {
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
  isCancelled: false,
  status: "upcoming",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  registeredAttendeeCount: 0,
  confirmedCheckInCount: 0,
  ticketRevenue: "0.00",
};

const attendees: EventAttendeesResponse = {
  attendees: [],
  pagination: {
    page: 1,
    limit: 6,
    totalItems: 0,
    totalPages: 0,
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

describe("useEventDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the requested event into a user-scoped query", async () => {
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

describe("useEventAttendees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the requested page into a user- and event-scoped query", async () => {
    const pageTwo = {
      ...attendees,
      pagination: { ...attendees.pagination, page: 2, totalPages: 2 },
    };
    vi.mocked(getEventAttendees).mockResolvedValue(pageTwo);

    const { queryClient, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useEventAttendees("user-1", "event-1", 2),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getEventAttendees).toHaveBeenCalledWith("event-1", 2);
    expect(
      queryClient.getQueryData([
        "events",
        "attendees",
        "user-1",
        "event-1",
        2,
      ]),
    ).toEqual(pageTwo);
  });

  it("does not fetch without a user or event id", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(
      () => useEventAttendees(null, undefined),
      { wrapper: Wrapper },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(getEventAttendees).not.toHaveBeenCalled();
  });
});
