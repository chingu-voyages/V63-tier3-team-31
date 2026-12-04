import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import type { User } from "../auth/types";
import type { EventResponse } from "../dashboard/types";
import { formatEventDateRange } from "../dashboard/services/dashboardMappers";
import { ApiError } from "@/lib/ApiError";
import EventDetails from "./EventDetails";

const mocks = vi.hoisted(() => ({
  useEventDetails: vi.fn(),
  useAuth: vi.fn(),
  deleteMutateAsync: vi.fn(),
  deleteIsPending: false,
  showMessage: vi.fn(),
}));

vi.mock("./hooks/useDeleteEvent", () => ({
  useDeleteEvent: () => ({
    mutateAsync: mocks.deleteMutateAsync,
    isPending: mocks.deleteIsPending,
  }),
}));

vi.mock("@/lib/showMessage", () => ({ showMessage: mocks.showMessage }));

vi.mock("./hooks/useEventsQueries", () => ({
  useEventDetails: mocks.useEventDetails,
}));

vi.mock("../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

type QueryMock = {
  data?: EventResponse;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: Mock;
};

const user: User = {
  id: "user-1",
  name: "Ada Lovelace",
  accountType: "registered",
};

const event: EventResponse = {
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
  status: "upcoming",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

function successQuery(data: EventResponse): QueryMock {
  return {
    data,
    isPending: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: vi.fn().mockResolvedValue(undefined),
  };
}

function renderDetails(query: QueryMock, refreshUser = vi.fn()) {
  mocks.useEventDetails.mockReturnValue(query);
  mocks.useAuth.mockReturnValue({ user, refreshUser });

  return render(
    <MemoryRouter initialEntries={["/events/event-1"]}>
      <Routes>
        <Route path="/events/:id" element={<EventDetails />} />
        <Route path="/events" element={<h1>Events list</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("EventDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.deleteIsPending = false;
  });

  it("loads the requested event and renders details from the API response", () => {
    renderDetails(successQuery(event));

    expect(mocks.useEventDetails).toHaveBeenCalledWith("user-1", "event-1");
    expect(
      screen.getByRole("heading", { name: "Community Meetup" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatEventDateRange(event.startAt, event.endAt)),
    ).toBeInTheDocument();
    expect(screen.getByText(event.description)).toBeInTheDocument();
    expect(screen.getByText("Main Hall")).toBeInTheDocument();
    expect(screen.getByText("physical")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    expect(screen.getByText("12.50 USD")).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to events" }),
    ).toHaveAttribute("href", "/events");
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
      screen.getByRole("link", { name: "Back to events" }),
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
});
