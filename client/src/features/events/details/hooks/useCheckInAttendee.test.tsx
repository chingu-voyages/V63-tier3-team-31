import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useCheckInAttendee } from "./useCheckInAttendee";

const mocks = vi.hoisted(() => ({ checkInEventAttendee: vi.fn() }));

vi.mock("../services/eventDetailsService", () => ({
  checkInEventAttendee: mocks.checkInEventAttendee,
}));

describe("useCheckInAttendee", () => {
  it("refreshes the attendee list and event details after check-in", async () => {
    mocks.checkInEventAttendee.mockResolvedValue({ attendee: {} });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const keys = {
      attendeePageOne: ["events", "attendees", "user-1", "event-1", 1],
      attendeePageTwo: ["events", "attendees", "user-1", "event-1", 2],
      details: ["events", "detail", "user-1", "event-1"],
      otherEvent: ["events", "detail", "user-1", "event-2"],
    };
    for (const key of Object.values(keys)) queryClient.setQueryData(key, {});

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
    const { result } = renderHook(
      () => useCheckInAttendee("user-1", "event-1"),
      { wrapper },
    );

    await act(() => result.current.mutateAsync("attendee-1"));

    expect(mocks.checkInEventAttendee).toHaveBeenCalledWith(
      "event-1",
      "attendee-1",
    );
    expect(queryClient.getQueryState(keys.attendeePageOne)?.isInvalidated).toBe(
      true,
    );
    expect(queryClient.getQueryState(keys.attendeePageTwo)?.isInvalidated).toBe(
      true,
    );
    expect(queryClient.getQueryState(keys.details)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(keys.otherEvent)?.isInvalidated).toBe(
      false,
    );
  });
});
