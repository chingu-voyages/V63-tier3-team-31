import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import Events from "./Events";
import type { User } from "../auth/types";
import type {
  DashboardSummary,
  EventResponse,
  EventsResponse,
  PaginationMeta,
} from "../dashboard/types";
import { formatEventDateRange } from "../dashboard/services/dashboardMappers";
import { ApiError } from "@/lib/ApiError";

const mocks = vi.hoisted(() => ({
  useEventSummary: vi.fn(),
  useEventsList: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock("./hooks/useEventsQueries", () => ({
  useEventSummary: mocks.useEventSummary,
  useEventsList: mocks.useEventsList,
}));

vi.mock("../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

type QueryMock<T> = {
  data?: T;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: Mock;
};

type RenderOptions = {
  summaryQuery?: QueryMock<DashboardSummary>;
  listQuery?: QueryMock<EventsResponse>;
  refreshUser?: Mock;
};

const defaultUser: User = {
  id: "user-1",
  name: "Ada Lovelace",
  email: "anna@example.com",
  accountType: "registered",
};

const summary: DashboardSummary = {
  totalEvents: 5,
  ongoing: 1,
  upcoming: 2,
  completed: 2,
};

function successQuery<T>(data: T): QueryMock<T> {
  return {
    data,
    isPending: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: vi.fn().mockResolvedValue(undefined),
  };
}

function pendingQuery<T>(): QueryMock<T> {
  return {
    isPending: true,
    isError: false,
    isFetching: true,
    error: null,
    refetch: vi.fn().mockResolvedValue(undefined),
  };
}

function errorQuery<T>(
  error: unknown,
  refetch: Mock = vi.fn().mockResolvedValue(undefined),
  isFetching = false,
): QueryMock<T> {
  return {
    isPending: false,
    isError: true,
    isFetching,
    error,
    refetch,
  };
}

function makeEvent(
  id: string,
  name: string,
  status: EventResponse["status"],
  overrides: Partial<EventResponse> = {},
): EventResponse {
  return {
    id,
    userId: "user-1",
    name,
    description: "",
    venue: "Main Hall",
    eventType: "physical",
    startAt: "2026-12-10T18:00:00.000Z",
    endAt: "2026-12-10T21:00:00.000Z",
    expectedAttendance: 20,
    ticketPrice: "0.00",
    currency: "USD",
    registrationLink: null,
    imageUrl: null,
    isCancelled: status === "cancelled",
    status,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function eventsResponse(
  events: EventResponse[],
  pagination: Partial<PaginationMeta> = {},
): EventsResponse {
  return {
    events,
    pagination: {
      page: 1,
      limit: 10,
      totalItems: events.length,
      totalPages: events.length === 0 ? 0 : 1,
      ...pagination,
    },
  };
}

function renderEvents({
  summaryQuery = successQuery(summary),
  listQuery = successQuery(eventsResponse([])),
  refreshUser,
}: RenderOptions = {}) {
  mocks.useEventSummary.mockReturnValue(summaryQuery);
  mocks.useEventsList.mockReturnValue(listQuery);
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

function getEventListSection() {
  const heading = screen.getByRole("heading", {
    name: "Your events",
    level: 2,
  });
  const section = heading.closest("section");

  expect(section).not.toBeNull();

  return section as HTMLElement;
}

function getLatestListParams() {
  return mocks.useEventsList.mock.calls.at(-1)?.[1];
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
    renderEvents();

    expect(
      screen.getByRole("heading", { name: "Events", level: 1 }),
    ).toBeInTheDocument();
    expectSummaryValue("Total Events", 5);
    expectSummaryValue("Ongoing", 1);
    expectSummaryValue("Upcoming", 2);
    expectSummaryValue("Completed", 2);
  });

  it("renders a loading skeleton while the summary is pending", () => {
    renderEvents({ summaryQuery: pendingQuery() });

    expect(
      screen.getByRole("status", { name: "Loading events summary" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Total Events")).not.toBeInTheDocument();
  });

  it("renders an error state and retries the summary query", () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    renderEvents({
      summaryQuery: errorQuery(new Error("Request failed"), refetch),
    });

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByText("Something went wrong. Please try again later"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("disables retry while the summary is refetching", () => {
    renderEvents({
      summaryQuery: errorQuery(new Error("Request failed"), undefined, true),
    });

    expect(screen.getByRole("button", { name: "Retrying..." })).toBeDisabled();
  });

  it("refreshes the user on an unauthorized summary response", async () => {
    const refreshUser = vi.fn().mockResolvedValue(undefined);
    renderEvents({
      summaryQuery: errorQuery(new ApiError("Not signed in", 401)),
      refreshUser,
    });

    expect(
      screen.getByRole("status", { name: "Loading events summary" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
  });

  it("renders event cards in the order returned by the API", () => {
    const ongoing = makeEvent(
      "event-1",
      "Design Systems Meetup",
      "ongoing",
      { startAt: "2026-12-20T18:00:00.000Z" },
    );
    const upcoming = makeEvent(
      "event-2",
      "Community Hack Night",
      "upcoming",
      { startAt: "2026-12-10T18:00:00.000Z" },
    );
    const completed = makeEvent(
      "event-3",
      "Launch Party",
      "completed",
      { startAt: "2026-12-01T18:00:00.000Z" },
    );
    const cancelled = makeEvent(
      "event-4",
      "Winter Gala",
      "cancelled",
      { startAt: "2026-12-05T18:00:00.000Z" },
    );

    renderEvents({
      listQuery: successQuery(
        eventsResponse([ongoing, upcoming, completed, cancelled]),
      ),
    });

    const listSection = getEventListSection();
    const names = within(listSection)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    const links = within(listSection).getAllByRole("link");

    expect(names).toEqual([
      "Design Systems Meetup",
      "Community Hack Night",
      "Launch Party",
      "Winter Gala",
    ]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/events/event-1",
      "/events/event-2",
      "/events/event-3",
      "/events/event-4",
    ]);
    expect(links[0]).toHaveProperty("tabIndex", 0);
    links[0].focus();
    expect(links[0]).toHaveFocus();
  });

  it("renders upcoming events first when there are no ongoing events", () => {
    const upcoming = makeEvent("event-1", "Upcoming Meetup", "upcoming", {
      startAt: "2026-12-20T18:00:00.000Z",
    });
    const completed = makeEvent("event-2", "Past Meetup", "completed", {
      startAt: "2026-12-01T18:00:00.000Z",
    });

    renderEvents({
      listQuery: successQuery(eventsResponse([upcoming, completed])),
    });

    const names = within(getEventListSection())
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(names).toEqual(["Upcoming Meetup", "Past Meetup"]);
  });

  it("renders event details, status, and a venue fallback", () => {
    const ongoing = makeEvent(
      "event-1",
      "Design Systems Meetup",
      "ongoing",
      { venue: "Brooklyn Studio" },
    );
    const cancelled = makeEvent("event-2", "Winter Gala", "cancelled", {
      venue: null,
      startAt: "2026-12-12T18:00:00.000Z",
      endAt: "2026-12-12T22:00:00.000Z",
    });

    renderEvents({
      listQuery: successQuery(eventsResponse([ongoing, cancelled])),
    });

    const listSection = getEventListSection();

    expect(
      within(listSection).getByText("Design Systems Meetup"),
    ).toBeInTheDocument();
    expect(
      within(listSection).getByText(
        formatEventDateRange(ongoing.startAt, ongoing.endAt),
      ),
    ).toBeInTheDocument();
    expect(
      within(listSection).getByText("Brooklyn Studio"),
    ).toBeInTheDocument();
    expect(within(listSection).getByText("Venue TBD")).toBeInTheDocument();
    expect(within(listSection).getByText("Ongoing")).toBeInTheDocument();
    expect(within(listSection).getByText("Cancelled")).toBeInTheDocument();
  });

  it("truncates long event names and exposes the full title", () => {
    const longName =
      "An exceptionally long event name that should be truncated with an ellipsis";
    const event = makeEvent("event-1", longName, "upcoming");

    renderEvents({
      listQuery: successQuery(eventsResponse([event])),
    });

    const title = within(getEventListSection()).getByText(longName);

    expect(title).toHaveClass("truncate");
    expect(title).toHaveAttribute("title", longName);
  });

  it("uses responsive layouts for the event grid, filters, and pagination", () => {
    const event = makeEvent("event-1", "Responsive Meetup", "upcoming");

    renderEvents({
      listQuery: successQuery(
        eventsResponse([event], {
          totalItems: 1,
          totalPages: 1,
        }),
      ),
    });

    expect(getEventListSection().querySelector(".grid")).toHaveClass(
      "grid-cols-1",
      "sm:grid-cols-2",
      "xl:grid-cols-3",
    );
    expect(
      screen.getByRole("group", { name: "Filter events by status" })
        .parentElement,
    ).toHaveClass("flex-col", "lg:flex-row");
    expect(screen.getByText("Showing 1–1 of 1").parentElement).toHaveClass(
      "flex-col",
      "sm:flex-row",
    );
  });

  it("renders a loading skeleton while events are pending", () => {
    renderEvents({ listQuery: pendingQuery() });

    expect(
      screen.getByRole("status", { name: "Loading events list" }),
    ).toBeInTheDocument();
  });

  it("renders an error state and retries the events query", () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    renderEvents({
      listQuery: errorQuery(new Error("Request failed"), refetch),
    });

    expect(screen.getByRole("alert")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("refreshes the user on an unauthorized events response", async () => {
    const refreshUser = vi.fn().mockResolvedValue(undefined);
    renderEvents({
      listQuery: errorQuery(new ApiError("Not signed in", 401)),
      refreshUser,
    });

    expect(
      screen.getByRole("status", { name: "Loading events list" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
  });

  it("renders an empty state when there are no events", () => {
    renderEvents();

    expect(screen.getByText("No events yet")).toBeInTheDocument();
    expect(
      screen.getByText("Events you create will appear here."),
    ).toBeInTheDocument();
  });

  it("passes search to the list query and resets to the first page", () => {
    renderEvents({
      listQuery: successQuery(
        eventsResponse([], {
          page: 1,
          totalItems: 25,
          totalPages: 3,
        }),
      ),
    });

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    expect(getLatestListParams()).toMatchObject({ page: 2 });

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search events" }),
      { target: { value: "gala" } },
    );

    expect(getLatestListParams()).toMatchObject({
      page: 1,
      search: "gala",
    });
  });

  it("uses only the supported status filters and resets to the first page", () => {
    renderEvents({
      listQuery: successQuery(
        eventsResponse([], {
          page: 1,
          totalItems: 25,
          totalPages: 3,
        }),
      ),
    });

    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ongoing" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upcoming" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Completed" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancelled" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    fireEvent.click(screen.getByRole("button", { name: "Upcoming" }));

    expect(getLatestListParams()).toMatchObject({
      page: 1,
      status: "upcoming",
    });
    expect(screen.getByRole("button", { name: "Upcoming" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("retains search and status filters while changing pages", () => {
    renderEvents({
      listQuery: successQuery(
        eventsResponse([], {
          page: 1,
          totalItems: 25,
          totalPages: 3,
        }),
      ),
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search events" }),
      { target: { value: "gala" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Upcoming" }));
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    expect(getLatestListParams()).toMatchObject({
      page: 2,
      search: "gala",
      status: "upcoming",
    });
  });

  it("changes the page size and resets to the first page", () => {
    renderEvents({
      listQuery: successQuery(
        eventsResponse([], {
          page: 1,
          totalItems: 100,
          totalPages: 10,
        }),
      ),
    });

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Rows per page" }),
      { target: { value: "20" } },
    );

    expect(getLatestListParams()).toMatchObject({
      page: 1,
      limit: 20,
    });
  });

  it("uses backend pagination metadata for range and page controls", () => {
    renderEvents({
      listQuery: successQuery(
        eventsResponse([], {
          page: 3,
          limit: 10,
          totalItems: 25,
          totalPages: 3,
        }),
      ),
    });

    expect(screen.getByText("Showing 21–25 of 25")).toBeInTheDocument();
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Next page" }),
    ).toBeDisabled();
  });

  it("renders a distinct no-results state when filters are active", () => {
    renderEvents();

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search events" }),
      { target: { value: "missing" } },
    );

    expect(
      screen.getByText("No events match your filters"),
    ).toBeInTheDocument();
    expect(screen.queryByText("No events yet")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(getLatestListParams()).toMatchObject({
      page: 1,
      search: "",
      status: undefined,
    });
    expect(screen.getByText("No events yet")).toBeInTheDocument();
  });
});
