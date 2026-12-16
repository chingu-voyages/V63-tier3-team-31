import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import Dashboard from "./Dashboard";
import { ApiError } from "@/lib/ApiError";
import type { User } from "../auth/types";
import type {
  ActivityItem,
  DashboardEvent,
  DashboardSummary,
} from "./types";

const mocks = vi.hoisted(() => ({
  useDashboardSummary: vi.fn(),
  useHappeningNowEvent: vi.fn(),
  useUpcomingEvents: vi.fn(),
  useRecentActivities: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock("./hooks/useDashboardQueries", () => ({
  useDashboardSummary: mocks.useDashboardSummary,
  useHappeningNowEvent: mocks.useHappeningNowEvent,
  useUpcomingEvents: mocks.useUpcomingEvents,
  useRecentActivities: mocks.useRecentActivities,
}));

vi.mock("../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

type QueryMock = {
  data?: unknown;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: Mock;
};

type DashboardConfig = {
  summary: QueryMock;
  happeningNow: QueryMock;
  upcoming: QueryMock;
  activities: QueryMock;
  user?: User | null;
  refreshUser?: Mock;
};

function successQuery<T>(data: T): QueryMock {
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
    data: undefined,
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
): QueryMock {
  return {
    data: undefined,
    isPending: false,
    isError: true,
    isFetching: false,
    error,
    refetch,
  };
}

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

const happeningEvent: DashboardEvent = {
  id: "event-1",
  title: "Design Systems Meetup",
  dateTimeLabel: "Today 6:00 PM to 9:00 PM",
  venue: "Brooklyn Studio",
  status: "ongoing",
};

const upcomingEvents: DashboardEvent[] = [
  {
    id: "event-2",
    title: "Community Hack Night",
    dateTimeLabel: "Nov 28, 5:00 PM to 10:00 PM",
    venue: "Tech Hub Austin",
    status: "upcoming",
  },
  {
    id: "event-3",
    title: "Product Launch Party",
    dateTimeLabel: "Dec 5, 7:00 PM to 11:00 PM",
    venue: "The Grand Hall, Chicago",
    status: "upcoming",
  },
];

const activities: ActivityItem[] = [
  {
    id: "a1",
    type: "checked_in",
    text: "Priya Nair checked in",
    timeLabel: "6:42 PM",
  },
  {
    id: "a2",
    type: "checked_in",
    text: "Daniel Okafor checked in",
    timeLabel: "6:38 PM",
  },
  {
    id: "a3",
    type: "attendee_added",
    text: "Sofia Martinez added as attendee",
    timeLabel: "5:10 PM",
  },
  {
    id: "a4",
    type: "status_changed",
    text: "Event status changed to Ongoing",
    timeLabel: "5:55 PM",
  },
  {
    id: "a5",
    type: "event_created",
    text: "Community Hack Night created",
    timeLabel: "Yesterday",
  },
];

function successConfig(
  overrides: Partial<DashboardConfig> = {},
): DashboardConfig {
  return {
    summary: successQuery(summary),
    happeningNow: successQuery(happeningEvent),
    upcoming: successQuery(upcomingEvents),
    activities: successQuery(activities),
    ...overrides,
  };
}

function applyConfig(config: DashboardConfig) {
  mocks.useDashboardSummary.mockReturnValue(config.summary);
  mocks.useHappeningNowEvent.mockReturnValue(config.happeningNow);
  mocks.useUpcomingEvents.mockReturnValue(config.upcoming);
  mocks.useRecentActivities.mockReturnValue(config.activities);
  mocks.useAuth.mockReturnValue({
    user: config.user === undefined ? defaultUser : config.user,
    status: "authenticated",
    loginGuest: vi.fn(),
    logout: vi.fn(),
    refreshUser: config.refreshUser ?? vi.fn().mockResolvedValue(undefined),
  });
}

function setupDashboard(config: DashboardConfig) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
    },
  });

  const makeTree = () => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>
  );

  applyConfig(config);
  const view = render(makeTree());

  return {
    ...view,
    update(nextConfig: DashboardConfig) {
      applyConfig(nextConfig);
      view.rerender(makeTree());
    },
  };
}

function expectSummaryValue(label: string, value: number) {
  const summarySection = screen
    .getByText("Total Events")
    .closest("section");

  expect(summarySection).not.toBeNull();

  const labelElement = within(summarySection as HTMLElement).getByText(
    label,
  );

  expect(labelElement.previousElementSibling?.textContent).toBe(
    String(value),
  );
}

describe("Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("loading", () => {
    it("renders the skeleton while at least one query is pending", () => {
      setupDashboard(
        successConfig({
          summary: pendingQuery(),
        }),
      );

      expect(
        screen.getByRole("status", { name: "Loading dashboard data" }),
      ).toBeInTheDocument();
      expect(screen.queryByText("Total Events")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Happening now" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("success", () => {
    it("renders summary cards, happening now, upcoming events, and activities", () => {
      setupDashboard(successConfig());

      expectSummaryValue("Total Events", 5);
      expectSummaryValue("Ongoing", 1);
      expectSummaryValue("Upcoming", 2);
      expectSummaryValue("Completed", 2);

      expect(
        screen.getByText("Design Systems Meetup"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "View event: Design Systems Meetup" }),
      ).toHaveAttribute("href", "/events/event-1");
      expect(
        screen.getByText("Today 6:00 PM to 9:00 PM"),
      ).toBeInTheDocument();
      expect(screen.getByText("Brooklyn Studio")).toBeInTheDocument();

      expect(
        screen.getByText("Community Hack Night"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "View event: Community Hack Night" }),
      ).toHaveAttribute("href", "/events/event-2");
      expect(screen.getByText("Product Launch Party")).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "View event: Product Launch Party" }),
      ).toHaveAttribute("href", "/events/event-3");
      expect(
        screen.getByRole("link", { name: "View all events →" }),
      ).toHaveAttribute("href", "/events");

      for (const activity of activities) {
        expect(screen.getByText(activity.text)).toBeInTheDocument();
      }
    });

    it("truncates long dashboard event titles and exposes the full title", () => {
      const happeningTitle =
        "An exceptionally long ongoing event name that should be truncated";
      const upcomingTitle =
        "An exceptionally long upcoming event name that should be truncated";

      setupDashboard(
        successConfig({
          happeningNow: successQuery({
            ...happeningEvent,
            title: happeningTitle,
          }),
          upcoming: successQuery([
            {
              ...upcomingEvents[0],
              title: upcomingTitle,
            },
          ]),
        }),
      );

      const happeningHeading = screen.getByText(happeningTitle);
      const upcomingHeading = screen.getByText(upcomingTitle);

      expect(happeningHeading).toHaveClass("truncate");
      expect(happeningHeading).toHaveAttribute("title", happeningTitle);
      expect(upcomingHeading).toHaveClass("truncate");
      expect(upcomingHeading).toHaveAttribute("title", upcomingTitle);
    });
  });

  describe("no events", () => {
    it("renders the empty events state and keeps summary cards", () => {
      setupDashboard(
        successConfig({
          summary: successQuery({
            totalEvents: 0,
            ongoing: 0,
            upcoming: 0,
            completed: 0,
          }),
          happeningNow: successQuery(null),
          upcoming: successQuery([]),
          activities: successQuery([]),
        }),
      );

      expect(
        screen.getByRole("heading", { name: "No events yet" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Create your first event to get started."),
      ).toBeInTheDocument();

      expectSummaryValue("Total Events", 0);

      expect(
        screen.queryByRole("heading", { name: "Happening now" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Up next" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Recent activity" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("no ongoing event", () => {
    it("renders the happening-now empty message", () => {
      setupDashboard(
        successConfig({
          happeningNow: successQuery(null),
        }),
      );

      expect(
        screen.getByText("No event is happening right now."),
      ).toBeInTheDocument();
    });
  });

  describe("no upcoming events", () => {
    it("renders the upcoming events empty message", () => {
      setupDashboard(
        successConfig({
          upcoming: successQuery([]),
        }),
      );

      expect(
        screen.getByText("No upcoming events yet."),
      ).toBeInTheDocument();
    });
  });

  describe("no recent activity", () => {
    it("renders the recent activity empty message", () => {
      setupDashboard(
        successConfig({
          activities: successQuery([]),
        }),
      );

      expect(screen.getByText("No activity yet.")).toBeInTheDocument();
    });
  });

  describe("error", () => {
    it("renders the error state with a Retry button", () => {
      setupDashboard(
        successConfig({
          summary: errorQuery(new Error("Network error")),
        }),
      );

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Retry" }),
      ).toBeInTheDocument();
    });
  });

  describe("retry", () => {
    it("refetches all queries and shows Retrying while fetching", () => {
      const refetches = {
        summary: vi.fn().mockResolvedValue(undefined),
        happeningNow: vi.fn().mockResolvedValue(undefined),
        upcoming: vi.fn().mockResolvedValue(undefined),
        activities: vi.fn().mockResolvedValue(undefined),
      };

      const buildErrorConfig = (
        isFetching: boolean,
      ): DashboardConfig => ({
        summary: {
          ...errorQuery(new Error("Network error"), refetches.summary),
          isFetching,
        },
        happeningNow: {
          ...errorQuery(new Error("Network error"), refetches.happeningNow),
          isFetching,
        },
        upcoming: {
          ...errorQuery(new Error("Network error"), refetches.upcoming),
          isFetching,
        },
        activities: {
          ...errorQuery(new Error("Network error"), refetches.activities),
          isFetching,
        },
      });

      const view = setupDashboard(buildErrorConfig(false));

      fireEvent.click(screen.getByRole("button", { name: "Retry" }));

      expect(refetches.summary).toHaveBeenCalledTimes(1);
      expect(refetches.happeningNow).toHaveBeenCalledTimes(1);
      expect(refetches.upcoming).toHaveBeenCalledTimes(1);
      expect(refetches.activities).toHaveBeenCalledTimes(1);

      view.update(buildErrorConfig(true));

      expect(
        screen.getByRole("button", { name: "Retrying..." }),
      ).toBeInTheDocument();
    });
  });

  describe("unauthorized", () => {
    it("shows the loading state, refreshes the user, and hides the error state", () => {
      const refreshUser = vi.fn().mockResolvedValue(undefined);

      setupDashboard(
        successConfig({
          summary: errorQuery(
            new ApiError("Unauthorized", 401),
          ),
          refreshUser,
        }),
      );

      expect(
        screen.getByRole("status", { name: "Loading dashboard data" }),
      ).toBeInTheDocument();
      expect(refreshUser).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });
});
