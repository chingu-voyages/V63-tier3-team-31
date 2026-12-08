import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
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

async function addSampleAttendees(eventId: string) {
  return testDb.db
    .insert(attendees)
    .values([
      {
        eventId,
        name: "José Alvarez",
        email: "jose@example.com",
        registrationId: "REG-001",
      },
      {
        eventId,
        name: "María Gomez",
        email: "maria@example.com",
        registrationId: "REG-002",
      },
      {
        eventId,
        name: "Zoë Chang",
        email: "zoe@example.com",
        registrationId: "REG-003",
      },
    ])
    .returning({ id: attendees.id, name: attendees.name });
}

describe("GET /api/events/:eventId/attendees/search", () => {
  it("trims and matches attendee names case-insensitively without requiring accents", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const sampleAttendees = await addSampleAttendees(event.id);

    const search = new URLSearchParams({ q: "  jOsE  " });
    const response = await browser.get(
      `/api/events/${event.id}/attendees/search?${search}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.suggestions).toEqual([
      { id: sampleAttendees[0].id, name: "José Alvarez" },
    ]);
  });

  it("matches other accented names and returns every matching suggestion", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const sampleAttendees = await addSampleAttendees(event.id);

    const maria = await browser.get(
      `/api/events/${event.id}/attendees/search?q=MARIA`,
    );
    const letterE = await browser.get(
      `/api/events/${event.id}/attendees/search?q=zoe`,
    );

    expect(maria.body.suggestions).toEqual([
      { id: sampleAttendees[1].id, name: "María Gomez" },
    ]);
    expect(letterE.body.suggestions).toEqual([
      { id: sampleAttendees[2].id, name: "Zoë Chang" },
    ]);
  });

  it("returns an empty suggestion list when no names match", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    await addSampleAttendees(event.id);

    const response = await browser.get(
      `/api/events/${event.id}/attendees/search?q=nobody`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ suggestions: [] });
  });

  it.each([
    ["an empty keyword", "   "],
    ["a keyword longer than 100 characters", "a".repeat(101)],
  ])("rejects %s", async (_label, keyword) => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const query = new URLSearchParams({ q: keyword });

    const response = await browser.get(
      `/api/events/${event.id}/attendees/search?${query}`,
    );

    expect(response.status).toBe(400);
  });

  it("filters the attendee list to a selected attendee ID", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const sampleAttendees = await addSampleAttendees(event.id);

    const response = await browser.get(
      `/api/events/${event.id}/attendees?attendeeId=${sampleAttendees[1].id}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.attendees).toHaveLength(1);
    expect(response.body.attendees[0].id).toBe(sampleAttendees[1].id);
    expect(response.body.pagination.totalItems).toBe(1);
  });

  it("does not reveal suggestions for another host's event and requires authentication", async () => {
    const { browser } = await signIn();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const event = await addEvent(otherUser.id);
    await addSampleAttendees(event.id);
    const query = new URLSearchParams({ q: "jose" });

    const hidden = await browser.get(
      `/api/events/${event.id}/attendees/search?${query}`,
    );
    const unauthenticated = await request(createApp(testDb.db)).get(
      `/api/events/${event.id}/attendees/search?${query}`,
    );

    expect(hidden.status).toBe(404);
    expect(unauthenticated.status).toBe(401);
  });
});
