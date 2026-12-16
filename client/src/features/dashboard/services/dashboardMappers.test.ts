import { afterEach, describe, expect, it, vi } from "vitest";

import {
  formatEventDateRange,
  formatRelativeTime,
  mapActivityList,
  mapActivityType,
  mapEvent,
  mapSummary,
} from "./dashboardMappers";
import type {
  ActivityActionType,
  EventResponse,
  EventSummaryResponse,
  RecentActivityResponseItem,
} from "../types";

function createEvent(overrides: Partial<EventResponse> = {}): EventResponse {
  return {
    id: "event-1",
    userId: "user-1",
    name: "Design Systems Meetup",
    description: "A meetup about design systems.",
    venue: "Brooklyn Studio",
    eventType: "physical",
    startAt: "2025-05-12T09:00:00",
    endAt: "2025-05-12T13:00:00",
    expectedAttendance: 40,
    ticketPrice: "0",
    currency: "USD",
    registrationLink: null,
    imageUrl: null,
    isCancelled: false,
    status: "ongoing",
    createdAt: "2025-05-01T12:00:00.000Z",
    updatedAt: "2025-05-01T12:00:00.000Z",
    ...overrides,
  };
}

function createActivity(
  overrides: Partial<RecentActivityResponseItem> = {},
): RecentActivityResponseItem {
  return {
    id: "activity-1",
    userId: "user-1",
    eventId: "event-1",
    attendeeId: null,
    actionType: "attendee_checked_in",
    createdAt: "2025-05-12T09:00:00.000Z",
    message: "Priya Nair checked in",
    ...overrides,
  };
}

describe("mapSummary", () => {
  it("maps backend summary fields to dashboard summary fields", () => {
    const response: EventSummaryResponse = {
      totalEvents: 12,
      ongoingEvents: 3,
      upcomingEvents: 4,
      completedEvents: 5,
    };

    expect(mapSummary(response)).toEqual({
      totalEvents: 12,
      ongoing: 3,
      upcoming: 4,
      completed: 5,
    });
  });
});

describe("mapEvent", () => {
  it("uses the event name as the frontend title", () => {
    const event = createEvent({ name: "Community Hack Night" });

    expect(mapEvent(event).title).toBe("Community Hack Night");
  });

  it("falls back to Venue TBD when the venue is missing", () => {
    expect(mapEvent(createEvent({ venue: null })).venue).toBe("Venue TBD");
    expect(mapEvent(createEvent({ venue: "   " })).venue).toBe("Venue TBD");
  });

  it("passes the event image through, or leaves it undefined", () => {
    expect(
      mapEvent(createEvent({ imageUrl: "https://example.com/a.png" })).imageUrl,
    ).toBe("https://example.com/a.png");
    expect(mapEvent(createEvent({ imageUrl: null })).imageUrl).toBeUndefined();
  });

  it("keeps the provided venue", () => {
    const event = createEvent({ venue: "Tech Hub Austin" });

    expect(mapEvent(event).venue).toBe("Tech Hub Austin");
  });

  it("builds dateTimeLabel from startAt and endAt", () => {
    const event = createEvent({
      startAt: "2025-05-12T09:00:00",
      endAt: "2025-05-12T13:00:00",
    });

    expect(mapEvent(event).dateTimeLabel).toBe(
      "May 12, 9:00 AM to 1:00 PM",
    );
  });

  it("displays Date TBD for invalid event dates", () => {
    const event = createEvent({
      startAt: "not-a-date",
      endAt: "also-not-a-date",
    });

    expect(mapEvent(event).dateTimeLabel).toBe("Date TBD");
  });

  it("displays Date TBD for missing event dates", () => {
    const event = createEvent({ startAt: "", endAt: "" });

    expect(mapEvent(event).dateTimeLabel).toBe("Date TBD");
  });
});

describe("mapActivityType", () => {
  it("maps every supported backend activity action", () => {
    expect(mapActivityType("attendee_checked_in")).toBe("checked_in");
    expect(mapActivityType("attendee_added")).toBe("attendee_added");
    expect(mapActivityType("event_status_changed")).toBe("status_changed");
    expect(mapActivityType("check_in_reversed")).toBe("status_changed");
    expect(mapActivityType("event_created")).toBe("event_created");
    expect(mapActivityType("event_removed")).toBe("event_removed");
  });

  it("does not crash on an unknown activity type", () => {
    const unknownType = "legacy_unknown_action" as ActivityActionType;

    expect(() => mapActivityType(unknownType)).not.toThrow();
    expect(mapActivityType(unknownType)).toBe("status_changed");
  });
});

describe("mapActivityList", () => {
  it("maps activities and limits the result to five items", () => {
    const activities = Array.from({ length: 7 }, (_, index) =>
      createActivity({
        id: `activity-${index + 1}`,
        message: `Activity ${index + 1}`,
      }),
    );

    const result = mapActivityList(activities);

    expect(result).toHaveLength(5);
    expect(result.map((activity) => activity.id)).toEqual([
      "activity-1",
      "activity-2",
      "activity-3",
      "activity-4",
      "activity-5",
    ]);
  });

  it("maps the activity message and type", () => {
    const [result] = mapActivityList([
      createActivity({
        actionType: "event_created",
        message: "Community Hack Night created",
      }),
    ]);

    expect(result.text).toBe("Community Hack Night created");
    expect(result.type).toBe("event_created");
  });

  it("uses an empty time label for activities without a valid date", () => {
    const [result] = mapActivityList([
      createActivity({ createdAt: "not-a-date" }),
    ]);

    expect(result.timeLabel).toBe("");
  });
});

describe("formatEventDateRange", () => {
  it("includes both start and end times for same-day events", () => {
    expect(
      formatEventDateRange(
        "2025-05-12T09:00:00",
        "2025-05-12T13:00:00",
      ),
    ).toBe("May 12, 9:00 AM to 1:00 PM");
  });

  it("includes dates for both start and end on multi-day events", () => {
    expect(
      formatEventDateRange(
        "2025-05-12T09:00:00",
        "2025-05-14T17:00:00",
      ),
    ).toBe("May 12, 9:00 AM to May 14, 5:00 PM");
  });

  it("returns Date TBD when either date is invalid", () => {
    expect(formatEventDateRange("not-a-date", "2025-05-12T13:00:00")).toBe(
      "Date TBD",
    );
    expect(formatEventDateRange("2025-05-12T09:00:00", "nope")).toBe(
      "Date TBD",
    );
  });
});

describe("formatRelativeTime", () => {
  const fixedNow = new Date("2025-06-15T12:00:00").getTime();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function secondsBeforeNow(seconds: number) {
    return new Date(fixedNow - seconds * 1000).toISOString();
  }

  it("shows Just now for recent activity", () => {
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);

    expect(formatRelativeTime(secondsBeforeNow(30))).toBe("Just now");
  });

  it("uses minute formatting for timestamps under an hour old", () => {
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);

    expect(formatRelativeTime(secondsBeforeNow(5 * 60))).toBe(
      "5 minutes ago",
    );
  });

  it("uses hour formatting for timestamps under a day old", () => {
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);

    expect(formatRelativeTime(secondsBeforeNow(3 * 60 * 60))).toBe(
      "3 hours ago",
    );
  });

  it("uses day formatting for timestamps under a week old", () => {
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);

    expect(formatRelativeTime(secondsBeforeNow(2 * 24 * 60 * 60))).toBe(
      "2 days ago",
    );
  });
});
