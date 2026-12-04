import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useDeleteEvent } from "./useDeleteEvent";

const mocks = vi.hoisted(() => ({ deleteEvent: vi.fn() }));

vi.mock("../services/eventDetailsService", () => ({
  deleteEvent: mocks.deleteEvent,
}));

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const keys = {
    dashboard: ["dashboard", "user-1"],
    list: ["events", "list", "user-1", { page: 1, limit: 10 }],
    summary: ["events", "summary", "user-1"],
    deletedDetail: ["events", "detail", "user-1", "event-1"],
    otherDetail: ["events", "detail", "user-1", "event-2"],
  };
  for (const key of Object.values(keys)) queryClient.setQueryData(key, {});

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useDeleteEvent(), { wrapper });
  const isStale = (key: readonly unknown[]) =>
    queryClient.getQueryState(key)?.isInvalidated;

  return { result, keys, isStale };
}

describe("useDeleteEvent", () => {
  it("deletes the event and marks the dashboard, list, summary and its detail stale", async () => {
    mocks.deleteEvent.mockResolvedValue(undefined);
    const { result, keys, isStale } = setup();

    await act(() => result.current.mutateAsync("event-1"));

    expect(mocks.deleteEvent.mock.calls[0][0]).toBe("event-1");
    expect(isStale(keys.dashboard)).toBe(true);
    expect(isStale(keys.list)).toBe(true);
    expect(isStale(keys.summary)).toBe(true);
    expect(isStale(keys.deletedDetail)).toBe(true);
    expect(isStale(keys.otherDetail)).toBe(false);
  });

  it("leaves the cache alone when the delete fails", async () => {
    mocks.deleteEvent.mockRejectedValue(new Error("boom"));
    const { result, keys, isStale } = setup();

    await act(() => result.current.mutateAsync("event-1").catch(() => undefined));

    expect(isStale(keys.dashboard)).toBe(false);
    expect(isStale(keys.list)).toBe(false);
  });
});
