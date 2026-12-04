import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { apiFetch } from "@/lib/apiFetch";
import {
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
