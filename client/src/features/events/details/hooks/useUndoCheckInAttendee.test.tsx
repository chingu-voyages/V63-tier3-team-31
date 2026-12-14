import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/ApiError";
import type { EventAttendee, EventAttendeesResponse, EventDetailsResponse } from "../types";
import { useUndoCheckInAttendee } from "./useUndoCheckInAttendee";

const mocks = vi.hoisted(() => ({ undoCheckInEventAttendee: vi.fn() }));

vi.mock("../services/eventDetailsService", () => ({
  undoCheckInEventAttendee: mocks.undoCheckInEventAttendee,
}));

const attendee: EventAttendee = {
  id: "attendee-1",
  eventId: "event-1",
  name: "Alex Guest",
  email: "alex@example.com",
  promotionalSource: null,
  registrationId: "REG-001",
  registeredAt: "2026-12-01T10:00:00.000Z",
  checkedIn: true,
  checkedInAt: "2026-12-01T11:00:00.000Z",
};

const event: EventDetailsResponse = {
  id: "event-1",
  userId: "user-1",
  name: "Test event",
  description: "An event.",
  venue: "Hall",
  eventType: "physical",
  startAt: "2026-12-10T18:00:00.000Z",
  endAt: "2026-12-10T21:00:00.000Z",
  expectedAttendance: 50,
  ticketPrice: "12.50",
  currency: "USD",
  registrationLink: null,
  imageUrl: null,
  isCancelled: false,
  status: "upcoming",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  registeredAttendeeCount: 1,
  confirmedCheckInCount: 1,
  ticketRevenue: "12.50",
};

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const attendeeKey = ["events", "attendees", "user-1", "event-1", 1] as const;
  const eventKey = ["events", "detail", "user-1", "event-1"] as const;
  const dashboardKey = ["dashboard", "recent-activities", "user-1"] as const;
  const attendeePage: EventAttendeesResponse = {
    attendees: [attendee],
    pagination: { page: 1, limit: 6, totalItems: 1, totalPages: 1 },
  };
  queryClient.setQueryData(attendeeKey, attendeePage);
  queryClient.setQueryData(eventKey, event);
  queryClient.setQueryData(dashboardKey, []);

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => useUndoCheckInAttendee("user-1", "event-1"),
    { wrapper },
  );

  return { result, queryClient, attendeeKey, eventKey, dashboardKey };
}

describe("useUndoCheckInAttendee", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates attendee and confirmed count once and refreshes dashboard activity", async () => {
    mocks.undoCheckInEventAttendee.mockResolvedValue({
      message: "Attendee check-in undone successfully",
      attendee: { ...attendee, checkedIn: false, checkedInAt: null },
    });
    const { result, queryClient, attendeeKey, eventKey, dashboardKey } = setup();

    await act(() => result.current.mutateAsync("attendee-1"));

    expect(mocks.undoCheckInEventAttendee).toHaveBeenCalledWith(
      "event-1",
      "attendee-1",
    );
    expect(
      queryClient.getQueryData<EventAttendeesResponse>(attendeeKey)?.attendees[0],
    ).toMatchObject({ checkedIn: false, checkedInAt: null });
    expect(
      queryClient.getQueryData<EventDetailsResponse>(eventKey)
        ?.confirmedCheckInCount,
    ).toBe(0);
    expect(queryClient.getQueryState(attendeeKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(eventKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(dashboardKey)?.isInvalidated).toBe(true);
  });

  it("keeps the original attendee and count when the undo request fails", async () => {
    mocks.undoCheckInEventAttendee.mockRejectedValue(new ApiError("Server error", 500));
    const { result, queryClient, attendeeKey, eventKey } = setup();

    await act(() =>
      result.current.mutateAsync("attendee-1").catch(() => undefined),
    );

    expect(
      queryClient.getQueryData<EventAttendeesResponse>(attendeeKey)?.attendees[0],
    ).toMatchObject({ checkedIn: true, checkedInAt: attendee.checkedInAt });
    expect(
      queryClient.getQueryData<EventDetailsResponse>(eventKey)
        ?.confirmedCheckInCount,
    ).toBe(1);
  });

  it("refreshes attendee and event data after a conflict", async () => {
    mocks.undoCheckInEventAttendee.mockRejectedValue(new ApiError("Conflict", 409));
    const { result, queryClient, attendeeKey, eventKey } = setup();

    await act(() =>
      result.current.mutateAsync("attendee-1").catch(() => undefined),
    );

    expect(queryClient.getQueryState(attendeeKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(eventKey)?.isInvalidated).toBe(true);
  });
});
