import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { activityLogs } from "../db/schema/activityLogs.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { users } from "../db/schema/users.js";
import { createApp } from "../app.js";
import { createTestDb } from "./createTestDb.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.close();
});

async function addEvent(userId: string) {
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name: "Test event",
      description: "Event description",
      eventType: "physical",
      startAt: new Date("2026-12-10T18:00:00.000Z"),
      endAt: new Date("2026-12-10T21:00:00.000Z"),
      expectedAttendance: 50,
      ticketPrice: "12.50",
      currency: "USD",
    })
    .returning();
  return event;
}

async function signIn() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/guest-login");
  return { browser, userId: login.body.user.id as string };
}

describe("POST /api/events/:eventId/attendees", () => {
  it("creates an owner-scoped attendee with a unique registration ID and default check-in state", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const response = await browser.post(`/api/events/${event.id}/attendees`).send({
      name: "  Alex Guest  ",
      email: "  ALEX@example.com ",
      promotionalSource: "Social Media",
    });

    expect(response.status).toBe(201);
    expect(response.body.attendee).toEqual(
      expect.objectContaining({
        eventId: event.id,
        name: "Alex Guest",
        email: "alex@example.com",
        promotionalSource: "Social Media",
        registrationId: expect.stringMatching(/^REG-[0-9a-f-]{36}$/i),
        checkedIn: false,
        checkedInAt: null,
      }),
    );
    expect(await testDb.db.select().from(attendees)).toHaveLength(1);
    expect(await testDb.db.select().from(activityLogs)).toEqual([
      expect.objectContaining({
        userId,
        eventId: event.id,
        attendeeId: response.body.attendee.id,
        actionType: "attendee_added",
      }),
    ]);
  });

  it("allows an omitted promotional source", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const response = await browser.post(`/api/events/${event.id}/attendees`).send({
      name: "Alex Guest",
      email: "alex@example.com",
    });

    expect(response.status).toBe(201);
    expect(response.body.attendee.promotionalSource).toBeNull();
  });

  it("allows the same attendee to register for a different event", async () => {
    const { browser, userId } = await signIn();
    const firstEvent = await addEvent(userId);
    const secondEvent = await addEvent(userId);
    const attendee = { name: "Alex Guest", email: "alex@example.com" };

    const first = await browser
      .post(`/api/events/${firstEvent.id}/attendees`)
      .send(attendee);
    const second = await browser
      .post(`/api/events/${secondEvent.id}/attendees`)
      .send(attendee);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.attendee.registrationId).not.toBe(
      first.body.attendee.registrationId,
    );
    expect(await testDb.db.select().from(attendees)).toHaveLength(2);
  });

  it.each([
    ["missing name and email", {}, {
      name: "This is a required field",
      email: "This is a required field",
    }],
    ["invalid email", { name: "Alex", email: "invalid" }, {
      email: "Enter a valid email address",
    }],
    ["unsupported promotional source", {
      name: "Alex",
      email: "alex@example.com",
      promotionalSource: "Podcast",
    }, {
      promotionalSource: "Must be one of: Email, Referral, Website, Social Media",
    }],
    ["name longer than the database limit", {
      name: "A".repeat(101),
      email: "alex@example.com",
    }, {
      name: "Must be at most 100 characters",
    }],
  ])("rejects %s", async (_label, body, fields) => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const response = await browser
      .post(`/api/events/${event.id}/attendees`)
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual(fields);
    expect(await testDb.db.select().from(attendees)).toHaveLength(0);
  });

  it.each([
    ["name", "Alex Guest", "alex+other@example.com"],
    ["email", "Different Guest", "alex@example.com"],
  ])("rejects duplicate %s values without regard to case or surrounding whitespace", async (
    _field,
    name,
    email,
  ) => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    await testDb.db.insert(attendees).values({
      eventId: event.id,
      name: "Alex Guest",
      email: "alex@example.com",
      registrationId: "REG-EXISTING",
    });

    const response = await browser.post(`/api/events/${event.id}/attendees`).send({
      name: ` ${name.toLowerCase()} `,
      email,
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "This attendee has been registered for the event",
    });
    expect(await testDb.db.select().from(attendees)).toHaveLength(1);
  });

  it("hides another host's event and requires authentication", async () => {
    const { browser } = await signIn();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const event = await addEvent(otherUser.id);
    const body = { name: "Alex", email: "alex@example.com" };

    const hidden = await browser
      .post(`/api/events/${event.id}/attendees`)
      .send(body);
    const unauthenticated = await request(createApp(testDb.db))
      .post(`/api/events/${event.id}/attendees`)
      .send(body);

    expect(hidden.status).toBe(404);
    expect(hidden.body).toEqual({ error: "Event not found" });
    expect(unauthenticated.status).toBe(401);
    expect(await testDb.db.select().from(attendees)).toHaveLength(0);
  });
});
