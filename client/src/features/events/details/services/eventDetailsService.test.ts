import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { apiFetch } from "@/lib/apiFetch";
import {
  checkInEventAttendee,
  createEventAttendee,
  deleteEvent,
  getEventAttendees,
  getEventById,
  searchEventAttendeeNames,
  undoCheckInEventAttendee,
  updateEvent,
} from "./eventDetailsService";

vi.mock("@/lib/apiFetch", () => ({
  apiFetch: vi.fn(),
}));

const mockedApiFetch = apiFetch as unknown as Mock;

describe("eventDetailsService", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("requests event details by encoded id", async () => {
    mockedApiFetch.mockResolvedValue({});

    await getEventById("event/with spaces");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces",
    );
  });

  it("creates an attendee with the supplied registration details", async () => {
    mockedApiFetch.mockResolvedValue({ attendee: {} });

    await createEventAttendee("event/with spaces", {
      name: "Alex Guest",
      email: "alex@example.com",
      promotionalSource: "Referral",
    });

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces/attendees",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Alex Guest",
          email: "alex@example.com",
          promotionalSource: "Referral",
        }),
      },
    );
  });

  it("requests check-in for an attendee using encoded ids", async () => {
    mockedApiFetch.mockResolvedValue({ attendee: {} });

    await checkInEventAttendee("event/1", "attendee/1");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2F1/attendees/attendee%2F1/check-in",
      { method: "POST" },
    );
  });

  it("requests to undo an attendee check-in using DELETE", async () => {
    mockedApiFetch.mockResolvedValue({ attendee: {} });

    await undoCheckInEventAttendee("event/1", "attendee/1");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2F1/attendees/attendee%2F1/check-in",
      { method: "DELETE" },
    );
  });

  it("deletes an event by encoded id", async () => {
    mockedApiFetch.mockResolvedValue(undefined);

    await deleteEvent("event/with spaces");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces",
      { method: "DELETE" },
    );
  });

  it("updates an event by encoded id using PUT", async () => {
    mockedApiFetch.mockResolvedValue({ event: {} });
    const payload = {
      name: "Updated event",
      eventType: "virtual" as const,
      venue: null,
      startAt: "2026-12-10T18:00:00.000Z",
      endAt: "2026-12-10T21:00:00.000Z",
      expectedAttendance: 50,
      ticketPrice: "10.00",
      status: "upcoming" as const,
      description: "Updated description",
      imageUrl: "https://example.com/image.png",
    };

    await updateEvent("event/with spaces", payload);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
  });

  it("requests a paginated attendee list by encoded event id", async () => {
    mockedApiFetch.mockResolvedValue({});

    await getEventAttendees("event/with spaces", 2, 6);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces/attendees?page=2&limit=6",
    );
  });

  it("requests only the attendee selected from search suggestions", async () => {
    mockedApiFetch.mockResolvedValue({});

    await getEventAttendees("event-1", 1, 6, "attendee-1");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event-1/attendees?page=1&limit=6&attendeeId=attendee-1",
    );
  });

  it("requests trimmed attendee-name suggestions", async () => {
    mockedApiFetch.mockResolvedValue({ suggestions: [] });

    await searchEventAttendeeNames("event/1", "  jose  ");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2F1/attendees/search?q=jose",
    );
  });
});
