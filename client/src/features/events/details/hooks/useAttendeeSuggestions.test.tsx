import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { searchEventAttendeeNames } from "../services/eventDetailsService";
import { useAttendeeSuggestions } from "./useAttendeeSuggestions";

vi.mock("../services/eventDetailsService", () => ({
  searchEventAttendeeNames: vi.fn(),
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };
}

describe("useAttendeeSuggestions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not search until a non-empty keyword is provided", () => {
    const { result } = renderHook(
      () => useAttendeeSuggestions("user-1", "event-1", "   "),
      { wrapper: createWrapper() },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(searchEventAttendeeNames).not.toHaveBeenCalled();
  });

  it("trims the search keyword before requesting suggestions", async () => {
    vi.mocked(searchEventAttendeeNames).mockResolvedValue({
      suggestions: [{ id: "attendee-1", name: "José Alvarez" }],
    });

    const { result } = renderHook(
      () => useAttendeeSuggestions("user-1", "event-1", "  jose  "),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(searchEventAttendeeNames).toHaveBeenCalledWith("event-1", "jose");
    expect(result.current.data?.suggestions).toEqual([
      { id: "attendee-1", name: "José Alvarez" },
    ]);
  });
});
