import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { users } from "../db/schema/users.js";
import { createApp } from "../app.js";
import { createTestDb } from "./createTestDb.js";
import { calculateEventStatus } from "../utils/eventStatus.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.close();
});

async function addEvent(
  userId: string,
  values: Partial<typeof events.$inferInsert> = {},
) {
  const startAt = new Date(Date.now() - 60 * 60 * 1000);
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name: "Test event",
      description: "Event description",
      eventType: "physical",
      startAt,
      endAt: new Date(Date.now() + 60 * 60 * 1000),
      expectedAttendance: 50,
      ticketPrice: "12.50",
      currency: "USD",
      ...values,
    })
    .returning();

  return event;
}

async function signIn() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/guest-login");
  return { browser, userId: login.body.user.id as string };
}

describe("calculateEventStatus", () => {
  const startAt = new Date("2026-12-03T13:00:00.000Z");
  const endAt = new Date("2026-12-03T15:00:00.000Z");

  it("calculates upcoming, ongoing, and completed status at the event boundaries", () => {
    const event = { status: "upcoming" as const, startAt, endAt };

    expect(
      calculateEventStatus(event, new Date("2026-12-03T12:59:59.999Z")),
    ).toBe("upcoming");
    expect(calculateEventStatus(event, startAt)).toBe("ongoing");
    expect(calculateEventStatus(event, endAt)).toBe("completed");
  });

  it("preserves cancelled status regardless of the event dates", () => {
    expect(
      calculateEventStatus(
        { status: "cancelled", startAt, endAt },
        new Date("2026-12-03T14:00:00.000Z"),
      ),
    ).toBe("cancelled");
  });
});

describe("GET /api/events/:eventId", () => {
  it("returns event details with calculated status and current attendee metrics", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId, { status: "completed" });

    await testDb.db.insert(attendees).values([
      {
        eventId: event.id,
        name: "Checked In One",
        registrationId: "REG-001",
        checkedIn: true,
        checkedInAt: new Date(),
      },
      {
        eventId: event.id,
        name: "Checked In Two",
        registrationId: "REG-002",
        checkedIn: true,
        checkedInAt: new Date(),
      },
      {
        eventId: event.id,
        name: "Not Checked In",
        registrationId: "REG-003",
      },
    ]);

    const response = await browser.get(`/api/events/${event.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        id: event.id,
        name: "Test event",
        description: "Event description",
        status: "ongoing",
        expectedAttendance: 50,
        registeredAttendeeCount: 3,
        confirmedCheckInCount: 2,
        ticketRevenue: "37.50",
        currency: "USD",
      }),
    );
  });

  it("returns 404 for an event owned by another host", async () => {
    const { browser } = await signIn();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const event = await addEvent(otherUser.id);

    const response = await browser.get(`/api/events/${event.id}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Event not found" });
  });

  it("rejects invalid event IDs and unauthenticated requests", async () => {
    const { browser } = await signIn();
    const invalidId = await browser.get("/api/events/not-a-uuid");
    const unauthenticated = await request(createApp(testDb.db)).get(
      "/api/events/not-a-uuid",
    );

    expect(invalidId.status).toBe(400);
    expect(unauthenticated.status).toBe(401);
  });
});

describe("GET /api/events/:eventId/attendees", () => {
  it("returns all attendee fields and paginates in registration order", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const registeredAt = new Date("2026-11-01T10:00:00.000Z");

    await testDb.db.insert(attendees).values([
      {
        eventId: event.id,
        name: "First Attendee",
        email: "first@example.com",
        registrationId: "REG-001",
        registeredAt,
      },
      {
        eventId: event.id,
        name: "Second Attendee",
        registrationId: "REG-002",
        registeredAt: new Date(registeredAt.getTime() + 60_000),
      },
      {
        eventId: event.id,
        name: "Third Attendee",
        registrationId: "REG-003",
        registeredAt: new Date(registeredAt.getTime() + 120_000),
      },
    ]);

    const response = await browser.get(
      `/api/events/${event.id}/attendees?page=2&limit=2`,
    );

    expect(response.status).toBe(200);
    expect(response.body.attendees).toHaveLength(1);
    expect(response.body.attendees[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        eventId: event.id,
        name: "Third Attendee",
        email: null,
        registrationId: "REG-003",
        registeredAt: expect.any(String),
        checkedIn: false,
        checkedInAt: null,
      }),
    );
    expect(response.body.pagination).toEqual({
      page: 2,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("returns an empty list for events with no attendees", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const response = await browser.get(`/api/events/${event.id}/attendees`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      attendees: [],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
      },
    });
  });

  it("rejects invalid pagination and hides events owned by another host", async () => {
    const { browser } = await signIn();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const event = await addEvent(otherUser.id);

    const invalidPage = await browser.get(
      `/api/events/${event.id}/attendees?page=0`,
    );
    const hiddenEvent = await browser.get(
      `/api/events/${event.id}/attendees`,
    );

    expect(invalidPage.status).toBe(400);
    expect(hiddenEvent.status).toBe(404);
  });
});
