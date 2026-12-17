import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Analytics from "./Analytics";
import type { EventAnalyticsReport } from "../events/details/types";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useEventAnalytics: vi.fn(),
}));

vi.mock("../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("../events/details/hooks/useEventDetailsQueries", () => ({
  useEventAnalytics: mocks.useEventAnalytics,
}));

const report: EventAnalyticsReport = {
  id: "report-1",
  userId: "user-1",
  eventId: "event-1",
  generatedAt: "2026-12-10T21:10:00.000Z",
  metrics: {
    event: {
      id: "event-1",
      name: "Community Meetup",
      startAt: "2026-12-10T18:00:00.000Z",
      endAt: "2026-12-10T21:00:00.000Z",
      currency: "USD",
      ticketPrice: "10.00",
    },
    registeredAttendees: 6,
    expectedAttendees: 10,
    checkedInAttendees: 4,
    attendanceRate: 66.67,
    noShowRate: 33.33,
    noShowRateFinalized: true,
    averageCheckInTime: "2026-12-10T18:45:00.000Z",
    ticketRevenue: "60.00",
    demographics: null,
    promotionalSourceBreakdown: [
      { source: "Referral", attendeeCount: 3, percentage: 50 },
      { source: "Not Provided", attendeeCount: 3, percentage: 50 },
    ],
  },
  summary: "The event met 40 percent of expected attendance.",
  insights: ["Referral was the strongest recorded source."],
  recommendations: ["Promote referral registration for the next event."],
};

function renderAnalytics(entry = "/analytics?eventId=event-1") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/dashboard" element={<h1>Dashboard</h1>} />
        <Route path="/events/:id" element={<h1>Event Details</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Analytics report page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useAuth.mockReturnValue({
      user: {
        id: "user-1",
        name: "Ada",
        email: "ada@example.com",
        accountType: "registered",
      },
    });
  });

  it("displays a saved report and its event name, metrics, and recommendations", () => {
    mocks.useEventAnalytics.mockReturnValue({
      data: { report },
      isPending: false,
      isError: false,
    });

    renderAnalytics();

    expect(
      screen.getByRole("heading", { name: "Community Meetup" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Generated/)).toBeInTheDocument();
    expect(screen.getByText("66.67%")).toBeInTheDocument();
    expect(screen.getByText("33.33%")).toBeInTheDocument();
    expect(screen.getByText("4 / 10")).toBeInTheDocument();
    expect(screen.getByText("Referral")).toBeInTheDocument();
    expect(screen.getByText("$60.00")).toBeInTheDocument();
    expect(screen.getByText("Estimated ticket revenue")).toBeInTheDocument();
    expect(screen.getAllByText(/3 registrations \(50%\)/)).toHaveLength(2);
    expect(screen.getAllByText("Not Provided").length).toBeGreaterThanOrEqual(4);
    expect(
      screen.getByText("Promote referral registration for the next event."),
    ).toBeInTheDocument();
  });

  it("shows unavailable fields and not-provided recommendations", () => {
    mocks.useEventAnalytics.mockReturnValue({
      data: {
        report: {
          ...report,
          metrics: {
            ...report.metrics,
            noShowRate: null,
            noShowRateFinalized: false,
            averageCheckInTime: null,
            promotionalSourceBreakdown: [],
            ticketRevenue: null,
            demographics: null,
          },
        },
      },
      isPending: false,
      isError: false,
    });

    renderAnalytics();

    expect(screen.getAllByText("Not Provided").length).toBeGreaterThanOrEqual(5);
    expect(
      screen.getByText(
        "Not finalized until the event ends, unless cancelled",
      ),
    ).toBeInTheDocument();
  });

  it("shows loading and missing-report states", () => {
    mocks.useEventAnalytics.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
    });
    const { rerender } = renderAnalytics();
    expect(screen.getByRole("status")).toBeInTheDocument();

    mocks.useEventAnalytics.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    });
    rerender(
      <MemoryRouter initialEntries={["/analytics?eventId=event-1"]}>
        <Routes>
          <Route path="/analytics" element={<Analytics />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      screen.getByText("Saved analytics are unavailable or have not been generated."),
    ).toBeInTheDocument();
  });

  it("asks the host to select an event when eventId is missing", () => {
    mocks.useEventAnalytics.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
    });

    renderAnalytics("/analytics");

    expect(
      screen.getByText("Select an event to view its saved analytics."),
    ).toBeInTheDocument();
  });

  it("redirects guest users away without requesting analytics", () => {
    mocks.useAuth.mockReturnValue({
      user: {
        id: "guest-1",
        name: null,
        email: null,
        accountType: "guest",
      },
    });
    mocks.useEventAnalytics.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
    });

    renderAnalytics();

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(mocks.useEventAnalytics).toHaveBeenCalledWith(null, "event-1");
  });
});
