import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import EventDetails from "./EventDetails";
import type {
  EventAttendeesResponse,
  EventAttendee,
  EventDetailsResponse,
} from "./types";

const mocks = vi.hoisted(() => ({
  getEventById: vi.fn(),
  getEventAttendees: vi.fn(),
  createEventAttendee: vi.fn(),
  searchEventAttendeeNames: vi.fn(),
  refreshUser: vi.fn(),
  showMessage: vi.fn(),
}));

vi.mock("./services/eventDetailsService", () => ({
  getEventById: mocks.getEventById,
  getEventAttendees: mocks.getEventAttendees,
  createEventAttendee: mocks.createEventAttendee,
  searchEventAttendeeNames: mocks.searchEventAttendeeNames,
}));

vi.mock("./hooks/useDeleteEvent", () => ({
  useDeleteEvent: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({
    user: {
      id: "user-1",
      name: "Ada Lovelace",
      accountType: "registered",
    },
    refreshUser: mocks.refreshUser,
  }),
}));

vi.mock("@/lib/showMessage", () => ({
  showMessage: mocks.showMessage,
  showApiError: vi.fn(),
}));

const emptyEvent: EventDetailsResponse = {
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
  registeredAttendeeCount: 0,
  confirmedCheckInCount: 0,
  ticketRevenue: "0.00",
};

const addedAttendee: EventAttendee = {
  id: "attendee-1",
  eventId: "event-1",
  name: "Alex Guest",
  email: "alex@example.com",
  promotionalSource: "Referral",
  registrationId: "REG-001",
  registeredAt: "2026-12-08T10:00:00.000Z",
  checkedIn: false,
  checkedInAt: null,
};

function attendeesResponse(attendeeList: EventAttendee[]): EventAttendeesResponse {
  return {
    attendees: attendeeList,
    pagination: {
      page: 1,
      limit: 6,
      totalItems: attendeeList.length,
      totalPages: attendeeList.length ? 1 : 0,
    },
  };
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/events/event-1"]}>
        <Routes>
          <Route path="/events/:id" element={<EventDetails />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("EventDetails attendee refresh after adding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refreshes the attendee list and registered count after an attendee is added", async () => {
    const updatedEvent: EventDetailsResponse = {
      ...emptyEvent,
      registeredAttendeeCount: 1,
      ticketRevenue: "12.50",
    };
    mocks.getEventById
      .mockResolvedValueOnce(emptyEvent)
      .mockResolvedValue(updatedEvent);
    mocks.getEventAttendees
      .mockResolvedValueOnce(attendeesResponse([]))
      .mockResolvedValue(attendeesResponse([addedAttendee]));
    mocks.createEventAttendee.mockResolvedValue({ attendee: addedAttendee });

    setup();

    const registeredMetric = await screen.findByText("Registered Attendees");
    const metricCard = registeredMetric.closest("section");
    expect(metricCard).not.toBeNull();
    expect(within(metricCard as HTMLElement).getByText("0")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "Add Attendee" })[0]);
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByRole("textbox", { name: /Name/ }), {
      target: { value: "Alex Guest" },
    });
    fireEvent.change(dialog.getByRole("textbox", { name: /Email address/ }), {
      target: { value: "alex@example.com" },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Add Attendee" }));

    expect(await screen.findAllByText("Alex Guest")).not.toHaveLength(0);
    await waitFor(() =>
      expect(within(metricCard as HTMLElement).getByText("1")).toBeInTheDocument(),
    );
    expect(mocks.getEventById).toHaveBeenCalledTimes(2);
    expect(mocks.getEventAttendees).toHaveBeenCalledTimes(2);
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "success",
      "Attendee added successfully",
      "add-attendee-success",
    );
  });
});
