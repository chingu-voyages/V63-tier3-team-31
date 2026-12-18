import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import type { User } from "../../auth/types";
import type {
  EventAttendee,
  EventAttendeesResponse,
  EventDetailsResponse,
} from "./types";
import { ApiError } from "@/lib/ApiError";
import EventDetails from "./EventDetails";

const mocks = vi.hoisted(() => ({
  useEventDetails: vi.fn(),
  useEventAnalytics: vi.fn(),
  useEventAttendees: vi.fn(),
  useAttendeeSuggestions: vi.fn(),
  useAuth: vi.fn(),
  deleteMutateAsync: vi.fn(),
  deleteIsPending: false,
  cancelMutateAsync: vi.fn(),
  cancelIsPending: false,
  showMessage: vi.fn(),
  generateMutateAsync: vi.fn(),
  generateIsPending: false,
}));

vi.mock("./hooks/useCancelEvent", () => ({
  useCancelEvent: () => ({
    mutateAsync: mocks.cancelMutateAsync,
    isPending: mocks.cancelIsPending,
  }),
}));

vi.mock("./hooks/useDeleteEvent", () => ({
  useDeleteEvent: () => ({
    mutateAsync: mocks.deleteMutateAsync,
    isPending: mocks.deleteIsPending,
  }),
}));

vi.mock("@/lib/showMessage", () => ({ showMessage: mocks.showMessage }));

vi.mock("./hooks/useEventDetailsQueries", () => ({
  useEventAttendees: mocks.useEventAttendees,
  useEventDetails: mocks.useEventDetails,
  useEventAnalytics: mocks.useEventAnalytics,
}));

vi.mock("./hooks/useGenerateEventAnalytics", () => ({
  useGenerateEventAnalytics: () => ({
    mutateAsync: mocks.generateMutateAsync,
    isPending: mocks.generateIsPending,
  }),
}));

vi.mock("./hooks/useAttendeeSuggestions", () => ({
  useAttendeeSuggestions: mocks.useAttendeeSuggestions,
}));

vi.mock("../../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

type QueryMock = {
  data?: EventDetailsResponse;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: Mock;
};

type AttendeesQueryMock = {
  data?: EventAttendeesResponse;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: Mock;
};

const user: User = {
  id: "user-1",
  name: "Ada Lovelace",
  email: "anna@example.com",
  accountType: "registered",
};

const event: EventDetailsResponse = {
  id: "event-1",
  userId: "user-1",
  name: "Community Meetup",
  description: "A meetup for local makers.",
  venue: "Main Hall",
  eventType: "physical",
  startAt: "2026-12-10T18:00:00.000Z",
  endAt: "2026-12-10T21:00:00.000Z",
  expectedAttendance: 40,
  ticketPrice: "12.50",
  currency: "USD",
  registrationLink: null,
  imageUrl: null,
  isCancelled: false,
  status: "upcoming",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  registeredAttendeeCount: 6,
  confirmedCheckInCount: 2,
  ticketRevenue: "75.00",
};

const attendees: EventAttendee[] = Array.from({ length: 6 }, (_, index) => ({
  id: `attendee-${index + 1}`,
  eventId: event.id,
  name: `Attendee ${index + 1}`,
  email: `attendee${index + 1}@example.com`,
  promotionalSource: null,
  registrationId: `REG-${index + 1}`,
  registeredAt: `2026-12-0${index + 1}T10:00:00.000Z`,
  checkedIn: false,
  checkedInAt: null,
}));

function successAttendeesQuery(
  attendeeList: EventAttendee[] = attendees,
  totalItems = 8,
): AttendeesQueryMock {
  return {
    data: {
      attendees: attendeeList,
      pagination: {
        page: 1,
        limit: 6,
        totalItems,
        totalPages: Math.ceil(totalItems / 6),
      },
    },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  };
}

function successQuery(data: EventDetailsResponse): QueryMock {
  return {
    data,
    isPending: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: vi.fn().mockResolvedValue(undefined),
  };
}

function renderDetails(
  query: QueryMock,
  refreshUser = vi.fn(),
  attendeesQuery = successAttendeesQuery(),
  analyticsData: unknown = undefined,
  currentUser: User | null = user,
) {
  mocks.useEventDetails.mockReturnValue(query);
  mocks.useEventAnalytics.mockReturnValue({
    data: analyticsData,
    isPending: false,
    isError: true,
  });
  mocks.useEventAttendees.mockReturnValue(attendeesQuery);
  mocks.useAttendeeSuggestions.mockReturnValue({
    data: { suggestions: [] },
    isPending: false,
    isError: false,
    isSuccess: false,
    refetch: vi.fn(),
  });
  mocks.useAuth.mockReturnValue({ user: currentUser, refreshUser });
  const queryClient = new QueryClient();
  if (attendeesQuery.data) {
    queryClient.setQueryData(
      ["events", "attendees", user.id, "event-1", attendeesQuery.data.pagination.page],
      attendeesQuery.data,
    );
  }

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/events/event-1"]}>
        <Routes>
          <Route path="/events/:id" element={<EventDetails />} />
          <Route path="/events" element={<h1>Events list</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("EventDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deleteIsPending = false;
    mocks.cancelIsPending = false;
    mocks.generateIsPending = false;
    mocks.generateMutateAsync.mockResolvedValue(undefined);
  });

  it("loads event details and attendees from their APIs", () => {
    renderDetails(successQuery(event));

    expect(mocks.useEventDetails).toHaveBeenCalledWith("user-1", "event-1");
    expect(mocks.useEventAttendees).toHaveBeenCalledWith(
      "user-1",
      "event-1",
      1,
      null,
    );
    expect(
      screen.getByRole("heading", { name: "Community Meetup" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Date")).toBeInTheDocument();
    expect(screen.getByText("Time")).toBeInTheDocument();
    expect(screen.getByText(event.description)).toBeInTheDocument();
    expect(screen.getByText("Main Hall")).toBeInTheDocument();
    expect(screen.getByText("physical")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    expect(screen.getByText("Ticket Price")).toBeInTheDocument();
    expect(screen.getByText("$12.50")).toBeInTheDocument();
    expect(screen.queryByText("Ticket Revenue")).not.toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(screen.getAllByText("Attendee 1")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: "Back to Events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows generation loading and prevents duplicate requests", async () => {
    mocks.generateIsPending = true;
    renderDetails(successQuery(event));

    const button = screen.getByRole("button", {
      name: "Generating analytics...",
    });
    expect(button).toBeDisabled();
  });

  it("generates analytics and shows success", async () => {
    const report = {
      report: {
        id: "report-1",
        userId: "user-1",
        eventId: "event-1",
        generatedAt: "2026-12-10T21:10:00.000Z",
        metrics: {
          event: {
            id: "event-1",
            name: "Community Meetup",
            startAt: event.startAt,
            endAt: event.endAt,
            currency: "USD",
            ticketPrice: event.ticketPrice,
          },
          registeredAttendees: 6,
          expectedAttendees: 40,
          checkedInAttendees: 2,
          ticketRevenue: "75.00",
          attendanceRate: 33.33,
          noShowRate: 66.67,
          noShowRateFinalized: true,
          averageCheckInTime: "2026-12-10T19:00:00.000Z",
          promotionalSourceBreakdown: [],
        },
        summary: "The event met 33.33 percent of registered attendance.",
        insights: ["Two attendees checked in."],
        recommendations: ["Promote the event earlier."],
      },
    };
    mocks.generateMutateAsync.mockResolvedValue(report);
    renderDetails(successQuery(event));

    fireEvent.click(
      screen.getByRole("button", { name: "Generate Event Analytics" }),
    );

    await waitFor(() =>
      expect(mocks.generateMutateAsync).toHaveBeenCalledTimes(1),
    );
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "success",
      "Event analytics generated successfully",
      "event-analytics-success",
    );
  });

  it("shows the required toast for lost connections", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.generateMutateAsync.mockRejectedValue(
      new ApiError("Connection lost. Please try again"),
    );
    renderDetails(successQuery(event));

    fireEvent.click(
      screen.getByRole("button", { name: "Generate Event Analytics" }),
    );

    await waitFor(() =>
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "error",
        "Connection problem. Check your internet connection and try again.",
        "event-analytics-error",
      ),
    );
    consoleError.mockRestore();
  });

  it("shows a clear retry message and logs server or provider failures", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.generateMutateAsync.mockRejectedValue(
      new ApiError("Something went wrong. Please try again", 503),
    );
    renderDetails(successQuery(event));

    fireEvent.click(
      screen.getByRole("button", { name: "Generate Event Analytics" }),
    );

    await waitFor(() =>
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "error",
        "We couldn't generate the report right now. Please try again later.",
        "event-analytics-error",
      ),
    );
    expect(consoleError).toHaveBeenCalledWith(
      "Event analytics generation failed",
      {
        status: 503,
        message: "Something went wrong. Please try again",
      },
    );
    consoleError.mockRestore();
  });

  it("explains when AI analytics is rate-limited", async () => {
    mocks.generateMutateAsync.mockRejectedValue(
      new ApiError("Something went wrong. Please try again", 429),
    );
    renderDetails(successQuery(event));

    fireEvent.click(
      screen.getByRole("button", { name: "Generate Event Analytics" }),
    );

    await waitFor(() =>
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "error",
        "AI report generation is being rate-limited. Please try again later.",
        "event-analytics-error",
      ),
    );
  });

  it("shows View Event Analytics only when a saved report exists", () => {
    const reportResponse = {
      report: {
        id: "report-1",
        userId: "user-1",
        eventId: "event-1",
        generatedAt: "2026-12-10T21:10:00.000Z",
        metrics: {},
        summary: "Saved analysis",
        insights: [],
        recommendations: [],
      },
    };
    renderDetails(successQuery(event), vi.fn(), successAttendeesQuery(), reportResponse);

    expect(
      screen.getByRole("link", { name: "View Event Analytics" }),
    ).toHaveAttribute("href", "/analytics?eventId=event-1");
  });

  it("hides analytics actions and skips the report query for guest users", () => {
    renderDetails(
      successQuery(event),
      vi.fn(),
      successAttendeesQuery(),
      undefined,
      { ...user, accountType: "guest" },
    );

    expect(
      screen.queryByRole("button", { name: "Generate Event Analytics" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View Event Analytics" }),
    ).not.toBeInTheDocument();
    expect(mocks.useEventAnalytics).toHaveBeenCalledWith(null, "event-1");
  });

  it("opens the shared event form with the current details for the owner", () => {
    renderDetails(successQuery(event));

    fireEvent.click(screen.getByRole("button", { name: "Edit event" }));

    expect(screen.getByRole("dialog", { name: "Edit Event" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Event Name/i)).toHaveValue(event.name);
    expect(screen.getByLabelText(/Event Venue/i)).toHaveValue(event.venue);
    expect(screen.getByLabelText(/Event Type/i)).toHaveValue(event.eventType);
  });

  it("does not show the edit action for an event not owned by the current Host", () => {
    renderDetails(successQuery({ ...event, userId: "another-user" }));

    expect(screen.queryByRole("button", { name: "Edit event" })).not.toBeInTheDocument();
  });

  it("shows a loading state while the detail query is pending", () => {
    renderDetails({
      isPending: true,
      isError: false,
      isFetching: true,
      error: null,
      refetch: vi.fn(),
    });

    expect(
      screen.getByRole("status", { name: "Loading event details" }),
    ).toBeInTheDocument();
  });

  it("shows an attendee loading state when their request is pending", () => {
    renderDetails(successQuery(event), vi.fn(), {
      isPending: true,
      isError: false,
      isFetching: true,
      refetch: vi.fn(),
    });

    expect(
      screen.getByRole("status", { name: "Loading attendees" }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when an event has no attendees", () => {
    renderDetails(
      successQuery({ ...event, registeredAttendeeCount: 0 }),
      vi.fn(),
      successAttendeesQuery([], 0),
    );

    expect(
      screen.getByRole("heading", { name: "No attendees yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("When someone registers, they’ll appear here."),
    ).toBeInTheDocument();
  });

  it("opens an accessible add-attendee form from the attendee section", () => {
    renderDetails(successQuery(event));

    fireEvent.click(screen.getByRole("button", { name: "Add Attendee" }));

    expect(
      screen.getByRole("dialog", { name: "Add Attendee" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Name/ })).toBeRequired();
    expect(
      screen.getByRole("textbox", { name: /Email address/ }),
    ).toBeRequired();
    expect(
      screen.getByRole("option", { name: "Select a source (optional)" }),
    ).toBeInTheDocument();
  });

  it("filters the attendee list after selecting a suggested name", async () => {
    renderDetails(successQuery(event));
    mocks.useAttendeeSuggestions.mockReturnValue({
      data: { suggestions: [{ id: "attendee-1", name: "José Alvarez" }] },
      isPending: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    });

    fireEvent.change(screen.getByRole("combobox", { name: "Search attendees" }), {
      target: { value: "jose" },
    });
    fireEvent.click(await screen.findByRole("option", { name: "José Alvarez" }));

    expect(mocks.useEventAttendees).toHaveBeenLastCalledWith(
      "user-1",
      "event-1",
      1,
      "attendee-1",
    );
  });

  it("shows a retry action when attendees cannot be loaded", () => {
    renderDetails(successQuery(event), vi.fn(), {
      isPending: false,
      isError: true,
      isFetching: false,
      refetch: vi.fn(),
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load event attendees.",
    );
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("expands a long description and exposes the full title in a tooltip", () => {
    const longTitle =
      "A very long community event title that needs to be truncated in the details layout";
    const longDescription = "A detailed event description. ".repeat(12);
    renderDetails(
      successQuery({ ...event, name: longTitle, description: longDescription }),
    );

    expect(
      screen.getByText(longTitle, { selector: ".truncate" }),
    ).toHaveAttribute("aria-describedby", "event-title-tooltip");
    expect(screen.getByRole("tooltip")).toHaveTextContent(longTitle);
    const description = screen.getByText(/A detailed event description/);
    expect(description).toHaveClass("line-clamp-2");

    fireEvent.click(screen.getByRole("button", { name: "Read more" }));

    expect(screen.getByRole("button", { name: "Read less" })).toBeInTheDocument();
    expect(description).toHaveClass(
      "whitespace-pre-wrap",
      "lg:max-h-24",
      "lg:overflow-y-auto",
    );
    expect(description).toHaveAttribute("tabindex", "0");
  });

  it("reveals more mobile attendees before requesting the next page", () => {
    renderDetails(successQuery(event));

    expect(screen.getByText("Showing 3 of 8 attendees")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load More" }));

    expect(screen.getByText("Showing 6 of 8 attendees")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load More" }));
    expect(mocks.useEventAttendees).toHaveBeenLastCalledWith(
      "user-1",
      "event-1",
      2,
      null,
    );
  });

  it("shows a not-found state for events unavailable to the user", () => {
    renderDetails({
      isPending: false,
      isError: true,
      isFetching: false,
      error: new ApiError("Not found", 404),
      refetch: vi.fn(),
    });

    expect(
      screen.getByRole("heading", { name: "Event not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to Events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows a retryable error state for other query failures", () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    renderDetails({
      isPending: false,
      isError: true,
      isFetching: false,
      error: new Error("Request failed"),
      refetch,
    });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  describe("deleting the event", () => {
    function openDeleteDialog() {
      fireEvent.click(screen.getByRole("button", { name: "Delete event" }));
      return screen.getByRole("alertdialog", { name: "Delete this event?" });
    }

    function confirmDelete(dialog: HTMLElement) {
      fireEvent.click(
        Array.from(dialog.querySelectorAll("button")).find(
          (button) => button.textContent === "Delete event",
        )!,
      );
    }

    it("asks for confirmation before deleting", () => {
      renderDetails(successQuery(event));

      const dialog = openDeleteDialog();

      expect(dialog).toHaveTextContent('"Community Meetup"');
      expect(dialog).toHaveTextContent("can't be undone");
      expect(mocks.deleteMutateAsync).not.toHaveBeenCalled();
    });

    it("closes without deleting on Cancel or Escape", () => {
      renderDetails(successQuery(event));

      openDeleteDialog();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

      openDeleteDialog();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

      expect(mocks.deleteMutateAsync).not.toHaveBeenCalled();
    });

    it("deletes the event, shows a toast and returns to the events list", async () => {
      mocks.deleteMutateAsync.mockResolvedValue(undefined);
      renderDetails(successQuery(event));

      confirmDelete(openDeleteDialog());

      expect(
        await screen.findByRole("heading", { name: "Events list" }),
      ).toBeInTheDocument();
      expect(mocks.deleteMutateAsync).toHaveBeenCalledWith("event-1");
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "success",
        "Event deleted",
        "delete-event-success",
      );
    });

    it("returns to the events list when the event was already deleted", async () => {
      mocks.deleteMutateAsync.mockRejectedValue(new ApiError("Not found", 404));
      renderDetails(successQuery(event));

      confirmDelete(openDeleteDialog());

      expect(
        await screen.findByRole("heading", { name: "Events list" }),
      ).toBeInTheDocument();
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "info",
        "This event was already deleted",
        "delete-event-error",
      );
    });

    it("keeps the dialog open with an error when the delete fails", async () => {
      mocks.deleteMutateAsync.mockRejectedValue(new ApiError("Server error", 500));
      renderDetails(successQuery(event));

      const dialog = openDeleteDialog();
      confirmDelete(dialog);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not delete the event. Please try again.",
      );
      expect(dialog).toBeInTheDocument();
    });

    it("reports a lost connection", async () => {
      mocks.deleteMutateAsync.mockRejectedValue(
        new ApiError("Connection lost. Please try again"),
      );
      renderDetails(successQuery(event));

      confirmDelete(openDeleteDialog());

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Connection lost. Please try again.",
      );
    });

    it("refreshes the session when it has expired", async () => {
      mocks.deleteMutateAsync.mockRejectedValue(new ApiError("Not signed in", 401));
      const refreshUser = vi.fn();
      renderDetails(successQuery(event), refreshUser);

      confirmDelete(openDeleteDialog());

      await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("disables the dialog buttons while deleting", () => {
      mocks.deleteIsPending = true;
      renderDetails(successQuery(event));

      const dialog = openDeleteDialog();

      expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
      expect(dialog).toHaveTextContent("Deleting...");
    });
  });

  describe("cancelling the event", () => {
    function openCancelDialog() {
      fireEvent.click(screen.getByRole("button", { name: "Cancel event" }));
      return screen.getByRole("alertdialog", { name: "Cancel this event?" });
    }

    function confirmCancel(dialog: HTMLElement) {
      fireEvent.click(
        Array.from(dialog.querySelectorAll("button")).find(
          (button) => button.textContent === "Cancel event",
        )!,
      );
    }

    it.each(["upcoming", "ongoing"] as const)(
      "offers to cancel an %s event owned by the Host",
      (status) => {
        renderDetails(successQuery({ ...event, status }));

        expect(screen.getByRole("button", { name: "Cancel event" })).toBeInTheDocument();
      },
    );

    it.each(["completed", "cancelled"] as const)(
      "does not offer to cancel a %s event",
      (status) => {
        renderDetails(
          successQuery({ ...event, status, isCancelled: status === "cancelled" }),
        );

        expect(
          screen.queryByRole("button", { name: "Cancel event" }),
        ).not.toBeInTheDocument();
      },
    );

    it("does not offer to cancel another Host's event", () => {
      renderDetails(successQuery({ ...event, userId: "another-user" }));

      expect(
        screen.queryByRole("button", { name: "Cancel event" }),
      ).not.toBeInTheDocument();
    });

    it("asks for confirmation, and closes without cancelling on Keep event or Escape", () => {
      renderDetails(successQuery(event));

      const dialog = openCancelDialog();
      expect(dialog).toHaveTextContent('"Community Meetup"');
      fireEvent.click(screen.getByRole("button", { name: "Keep event" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

      openCancelDialog();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

      expect(mocks.cancelMutateAsync).not.toHaveBeenCalled();
    });

    it("cancels the event, shows a toast and closes the dialog", async () => {
      mocks.cancelMutateAsync.mockResolvedValue({ event: { ...event, status: "cancelled" } });
      renderDetails(successQuery(event));

      confirmCancel(openCancelDialog());

      await waitFor(() =>
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
      );
      expect(mocks.cancelMutateAsync).toHaveBeenCalledWith({
        eventId: "event-1",
        userId: "user-1",
      });
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "success",
        "Event cancelled",
        "cancel-event-success",
      );
    });

    it("explains when the event has already ended", async () => {
      mocks.cancelMutateAsync.mockRejectedValue(new ApiError("Conflict", 409));
      renderDetails(successQuery(event));

      const dialog = openCancelDialog();
      confirmCancel(dialog);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "This event has already ended, so it can't be cancelled.",
      );
      expect(dialog).toBeInTheDocument();
    });

    it("keeps the dialog open with an error when the cancel fails", async () => {
      mocks.cancelMutateAsync.mockRejectedValue(new ApiError("Server error", 500));
      renderDetails(successQuery(event));

      confirmCancel(openCancelDialog());

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not cancel the event. Please try again.",
      );
    });

    it("refreshes the session when it has expired", async () => {
      mocks.cancelMutateAsync.mockRejectedValue(new ApiError("Not signed in", 401));
      const refreshUser = vi.fn();
      renderDetails(successQuery(event), refreshUser);

      confirmCancel(openCancelDialog());

      await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("disables the dialog buttons while cancelling", () => {
      mocks.cancelIsPending = true;
      renderDetails(successQuery(event));

      const dialog = openCancelDialog();

      expect(screen.getByRole("button", { name: "Keep event" })).toBeDisabled();
      expect(dialog).toHaveTextContent("Cancelling...");
    });
  });
});
