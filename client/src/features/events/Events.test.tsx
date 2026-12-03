import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import Events from "./Events";
import type { User } from "../auth/types";
import { ApiError } from "@/lib/ApiError";
import type { DashboardSummary } from "../dashboard/types";

const mocks = vi.hoisted(() => ({
  useEventSummary: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock("./hooks/useEventsQueries", () => ({
  useEventSummary: mocks.useEventSummary,
}));

vi.mock("../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

type QueryMock = {
  data?: DashboardSummary;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: Mock;
};

const defaultUser: User = {
  id: "user-1",
  name: "Ada Lovelace",
  accountType: "registered",
};

const summary: DashboardSummary = {
  totalEvents: 5,
  ongoing: 1,
  upcoming: 2,
  completed: 2,
};

function successQuery(data: DashboardSummary): QueryMock {
  return {
    data,
    isPending: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: vi.fn().mockResolvedValue(undefined),
  };
}

function pendingQuery(): QueryMock {
  return {
    isPending: true,
    isError: false,
    isFetching: true,
    error: null,
    refetch: vi.fn().mockResolvedValue(undefined),
  };
}

function errorQuery(
  error: unknown,
  refetch: Mock = vi.fn().mockResolvedValue(undefined),
  isFetching = false,
): QueryMock {
  return {
    isPending: false,
    isError: true,
    isFetching,
    error,
    refetch,
  };
}

function renderEvents(query: QueryMock, refreshUser?: Mock) {
  mocks.useEventSummary.mockReturnValue(query);
  mocks.useAuth.mockReturnValue({
    user: defaultUser,
    status: "authenticated",
    loginGuest: vi.fn(),
    logout: vi.fn(),
    refreshUser: refreshUser ?? vi.fn().mockResolvedValue(undefined),
  });

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Events />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function expectSummaryValue(label: string, value: number) {
  const summarySection = screen.getByText("Total Events").closest("section");

  expect(summarySection).not.toBeNull();

  const labelElement = within(summarySection as HTMLElement).getByText(label);

  expect(labelElement.previousElementSibling?.textContent).toBe(String(value));
}

describe("Events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the summary from the events summary query", () => {
    renderEvents(successQuery(summary));

    expect(
      screen.getByRole("heading", { name: "Events", level: 1 }),
    ).toBeInTheDocument();
    expectSummaryValue("Total Events", 5);
    expectSummaryValue("Ongoing", 1);
    expectSummaryValue("Upcoming", 2);
    expectSummaryValue("Completed", 2);
  });

  it("renders a loading skeleton while the summary is pending", () => {
    renderEvents(pendingQuery());

    expect(
      screen.getByRole("status", { name: "Loading events summary" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Total Events")).not.toBeInTheDocument();
  });

  it("renders an error state and retries the summary query", () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    renderEvents(errorQuery(new Error("Request failed"), refetch));

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByText("Something went wrong. Please try again later"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("disables retry while the summary is refetching", () => {
    renderEvents(errorQuery(new Error("Request failed"), undefined, true));

    expect(screen.getByRole("button", { name: "Retrying..." })).toBeDisabled();
  });

  it("refreshes the user on an unauthorized response", async () => {
    const refreshUser = vi.fn().mockResolvedValue(undefined);
    renderEvents(
      errorQuery(new ApiError("Not signed in", 401)),
      refreshUser,
    );

    expect(
      screen.getByRole("status", { name: "Loading events summary" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
  });
});
