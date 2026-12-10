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

describe("PUT /api/events/:eventId/attendees/:attendeeId", () => {
  it("allows an omitted promotionalSource", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const [attendee] = await testDb.db
      .insert(attendees)
      .values({
        eventId: event.id,
        name: "Alex Guest",
        email: "alex@example.com",
        promotionalSource: "Email",
        registrationId: "REG-OPTIONAL-SOURCE",
      })
      .returning();

    const response = await browser
      .put(`/api/events/${event.id}/attendees/${attendee.id}`)
      .send({
        name: "Alex Updated",
        email: "alex.updated@example.com",
      });

    expect(response.status).toBe(200);
    expect(response.body.attendee.promotionalSource).toBeNull();
  });

  it("edits editable fields, preserves immutable fields, and creates one activity log", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const [attendee] = await testDb.db
      .insert(attendees)
      .values({
        eventId: event.id,
        name: "Alex Guest",
        email: "alex@example.com",
        registrationId: "REG-EDIT",
        checkedIn: true,
        checkedInAt: new Date("2026-12-10T18:30:00.000Z"),
      })
      .returning();

    const response = await browser
      .put(`/api/events/${event.id}/attendees/${attendee.id}`)
      .send({
        id: attendee.id,
        eventId: "00000000-0000-0000-0000-000000000000",
        name: "  Jordan Smith  ",
        email: "  JORDAN@example.com ",
        promotionalSource: "  Social Media  ",
        registrationId: "CHANGED-REGISTRATION-ID",
        registeredAt: "2030-01-01T00:00:00.000Z",
        checkedIn: false,
        checkedInAt: null,
      });

    expect(response.status).toBe(200);
    expect(response.body.attendee).toEqual(
      expect.objectContaining({
        id: attendee.id,
        eventId: event.id,
        name: "Jordan Smith",
        email: "jordan@example.com",
        promotionalSource: "Social Media",
        checkedIn: true,
        checkedInAt: expect.any(String),
      }),
    );
    expect(await testDb.db.select().from(attendees)).toEqual([
      expect.objectContaining({
        id: attendee.id,
        eventId: event.id,
        name: "Jordan Smith",
        email: "jordan@example.com",
        promotionalSource: "Social Media",
        registrationId: "REG-EDIT",
        checkedIn: true,
        checkedInAt: new Date("2026-12-10T18:30:00.000Z"),
      }),
    ]);
    expect(await testDb.db.select().from(activityLogs)).toEqual([
      expect.objectContaining({
        userId,
        eventId: event.id,
        attendeeId: attendee.id,
        actionType: "attendee_edited",
      }),
    ]);
  });

  it("allows promotionalSource to be omitted and rejects invalid editable values", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const [attendee] = await testDb.db
      .insert(attendees)
      .values({
        eventId: event.id,
        name: "Alex Guest",
        email: "alex@example.com",
        registrationId: "REG-INVALID",
      })
      .returning();

    const response = await browser
      .put(`/api/events/${event.id}/attendees/${attendee.id}`)
      .send({
        name: " ",
        email: "not-an-email",
        promotionalSource: "Podcast",
        checkedIn: true,
      });

    expect(response.status).toBe(400);
    expect(response.body.fields).toEqual(
      expect.objectContaining({
        name: "This is a required field",
        email: "Enter a valid email address",
        promotionalSource: "Must be one of: Email, Referral, Website, Social Media",
      }),
    );
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(0);
  });

  it("hides another Host's event and mismatched attendees", async () => {
    const { browser, userId } = await signIn();
    const ownedEvent = await addEvent(userId);
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const otherEvent = await addEvent(otherUser.id);
    const [otherAttendee] = await testDb.db
      .insert(attendees)
      .values({
        eventId: otherEvent.id,
        name: "Other Guest",
        email: "other@example.com",
        registrationId: "REG-OTHER",
      })
      .returning();
    const [ownedAttendee] = await testDb.db
      .insert(attendees)
      .values({
        eventId: ownedEvent.id,
        name: "Owned Guest",
        email: "owned@example.com",
        registrationId: "REG-OWNED",
      })
      .returning();

    const hiddenEvent = await browser
      .put(`/api/events/${otherEvent.id}/attendees/${otherAttendee.id}`)
      .send({
        name: "Changed",
        email: "changed@example.com",
        promotionalSource: "Email",
      });
    const mismatchedAttendee = await browser
      .put(`/api/events/${ownedEvent.id}/attendees/${otherAttendee.id}`)
      .send({
        name: "Changed",
        email: "changed@example.com",
        promotionalSource: "Email",
      });

    expect(hiddenEvent.status).toBe(404);
    expect(hiddenEvent.body).toEqual({ error: "Event not found" });
    expect(mismatchedAttendee.status).toBe(404);
    expect(mismatchedAttendee.body).toEqual({ error: "Attendee not found" });
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(0);
  });
});
