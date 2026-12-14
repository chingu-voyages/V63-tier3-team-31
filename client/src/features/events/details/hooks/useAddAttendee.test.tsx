import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useAddAttendee } from "./useAddAttendee";

const mocks = vi.hoisted(() => ({ createEventAttendee: vi.fn() }));

vi.mock("../services/eventDetailsService", () => ({
  createEventAttendee: mocks.createEventAttendee,
}));

describe("useAddAttendee", () => {
  it("refreshes attendee pages and event details after adding an attendee", async () => {
    mocks.createEventAttendee.mockResolvedValue({ attendee: {} });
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
      () => useAddAttendee("user-1", "event-1"),
      { wrapper },
    );

    await act(() =>
      result.current.mutateAsync({
        name: "Alex Guest",
        email: "alex@example.com",
        promotionalSource: null,
      }),
    );

    expect(mocks.createEventAttendee).toHaveBeenCalledWith("event-1", {
      name: "Alex Guest",
      email: "alex@example.com",
      promotionalSource: null,
    });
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
