import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { apiFetch } from "@/lib/apiFetch";
import {
  checkInEventAttendee,
  createEventAttendee,
  deleteEvent,
  getEventAttendees,
  getEventById,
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

  it("deletes an event by encoded id", async () => {
    mockedApiFetch.mockResolvedValue(undefined);

    await deleteEvent("event/with spaces");

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces",
      { method: "DELETE" },
    );
  });

  it("requests a paginated attendee list by encoded event id", async () => {
    mockedApiFetch.mockResolvedValue({});

    await getEventAttendees("event/with spaces", 2, 6);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/events/event%2Fwith%20spaces/attendees?page=2&limit=6",
    );
  });
});
