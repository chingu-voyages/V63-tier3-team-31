import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { eq } from "drizzle-orm";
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

async function addAttendee(eventId: string) {
  const [attendee] = await testDb.db
    .insert(attendees)
    .values({
      eventId,
      name: "Alex Guest",
      email: "alex@example.com",
      registrationId: "REG-001",
    })
    .returning();
  return attendee;
}

async function setCheckedIn(attendeeId: string) {
  await testDb.db
    .update(attendees)
    .set({ checkedIn: true, checkedInAt: new Date("2026-12-10T18:00:00.000Z") })
    .where(eq(attendees.id, attendeeId));
}

describe("POST /api/events/:eventId/attendees/:attendeeId/check-in", () => {
  it("checks in the attendee, records activity, and updates event metrics", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const attendee = await addAttendee(event.id);

    const response = await browser.post(
      `/api/events/${event.id}/attendees/${attendee.id}/check-in`,
    );

    expect(response.status).toBe(200);
    expect(response.body.attendee).toEqual(
      expect.objectContaining({
        id: attendee.id,
        checkedIn: true,
        checkedInAt: expect.any(String),
      }),
    );
    expect(await testDb.db.select().from(attendees)).toEqual([
      expect.objectContaining({
        id: attendee.id,
        checkedIn: true,
        checkedInAt: expect.any(Date),
      }),
    ]);
    expect(await testDb.db.select().from(activityLogs)).toEqual([
      expect.objectContaining({
        userId,
        eventId: event.id,
        attendeeId: attendee.id,
        actionType: "attendee_checked_in",
        message: "Alex Guest checked in to Test event.",
      }),
    ]);

    const details = await browser.get(`/api/events/${event.id}`);
    expect(details.body.confirmedCheckInCount).toBe(1);
  });

  describe("DELETE /api/events/:eventId/attendees/:attendeeId/check-in", () => {
    it("undoes check-in, returns the attendee, and records activity", async () => {
      const { browser, userId } = await signIn();
      const event = await addEvent(userId);
      const attendee = await addAttendee(event.id);
      await setCheckedIn(attendee.id);

      const response = await browser.delete(
        `/api/events/${event.id}/attendees/${attendee.id}/check-in`,
      );

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        message: "Attendee check-in undone successfully",
        attendee: expect.objectContaining({
          id: attendee.id,
          checkedIn: false,
          checkedInAt: null,
        }),
      });
      expect(await testDb.db.select().from(attendees)).toEqual([
        expect.objectContaining({
          id: attendee.id,
          checkedIn: false,
          checkedInAt: null,
        }),
      ]);
      expect(await testDb.db.select().from(activityLogs)).toEqual([
        expect.objectContaining({
          userId,
          eventId: event.id,
          attendeeId: attendee.id,
          actionType: "attendee_check_in_undone",
          message: "Alex Guest's check-in to Test event was undone.",
        }),
      ]);

      const details = await browser.get(`/api/events/${event.id}`);
      expect(details.body.confirmedCheckInCount).toBe(0);
    });

    it("returns 409 for an attendee who is already not checked in", async () => {
      const { browser, userId } = await signIn();
      const event = await addEvent(userId);
      const attendee = await addAttendee(event.id);

      const response = await browser.delete(
        `/api/events/${event.id}/attendees/${attendee.id}/check-in`,
      );

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: "Attendee is not checked in" });
      expect(await testDb.db.select().from(activityLogs)).toHaveLength(0);
    });

    it("allows only one successful undo for concurrent requests", async () => {
      const { browser, userId } = await signIn();
      const event = await addEvent(userId);
      const attendee = await addAttendee(event.id);
      await setCheckedIn(attendee.id);
      const route = `/api/events/${event.id}/attendees/${attendee.id}/check-in`;

      const responses = await Promise.all([
        browser.delete(route),
        browser.delete(route),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
      expect(
        (await testDb.db.select().from(activityLogs)).filter(
          (log) => log.actionType === "attendee_check_in_undone",
        ),
      ).toHaveLength(1);
    });

    it("hides another Host's event and rejects an attendee from a different event", async () => {
      const { browser, userId } = await signIn();
      const ownedEvent = await addEvent(userId);
      const [otherUser] = await testDb.db.insert(users).values({}).returning();
      const otherEvent = await addEvent(otherUser.id);
      const otherAttendee = await addAttendee(otherEvent.id);
      const attendeeFromOtherOwnedEvent = await addAttendee(
        (await addEvent(userId)).id,
      );
      await setCheckedIn(otherAttendee.id);
      await setCheckedIn(attendeeFromOtherOwnedEvent.id);

      const hiddenEvent = await browser.delete(
        `/api/events/${otherEvent.id}/attendees/${otherAttendee.id}/check-in`,
      );
      const mismatchedAttendee = await browser.delete(
        `/api/events/${ownedEvent.id}/attendees/${attendeeFromOtherOwnedEvent.id}/check-in`,
      );

      expect(hiddenEvent.status).toBe(404);
      expect(hiddenEvent.body).toEqual({ error: "Event not found" });
      expect(mismatchedAttendee.status).toBe(404);
      expect(mismatchedAttendee.body).toEqual({ error: "Attendee not found" });
      expect(await testDb.db.select().from(activityLogs)).toHaveLength(0);
    });

    it("requires authentication and valid IDs", async () => {
      const { browser, userId } = await signIn();
      const event = await addEvent(userId);
      const attendee = await addAttendee(event.id);

      const invalidEventId = await browser.delete(
        `/api/events/not-a-uuid/attendees/${attendee.id}/check-in`,
      );
      const invalidAttendeeId = await browser.delete(
        `/api/events/${event.id}/attendees/not-a-uuid/check-in`,
      );
      const unauthenticated = await request(createApp(testDb.db)).delete(
        `/api/events/${event.id}/attendees/${attendee.id}/check-in`,
      );

      expect(invalidEventId.status).toBe(400);
      expect(invalidAttendeeId.status).toBe(400);
      expect(unauthenticated.status).toBe(401);
    });
  });

  it("is idempotent and only records the check-in once", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const attendee = await addAttendee(event.id);
    const route = `/api/events/${event.id}/attendees/${attendee.id}/check-in`;

    const first = await browser.post(route);
    const second = await browser.post(route);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.attendee.checkedIn).toBe(true);
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(1);
  });

  it("hides another host's event and rejects an attendee from a different event", async () => {
    const { browser, userId } = await signIn();
    const ownedEvent = await addEvent(userId);
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const otherEvent = await addEvent(otherUser.id);
    const otherAttendee = await addAttendee(otherEvent.id);
    const attendeeFromOtherOwnedEvent = await addAttendee(
      (await addEvent(userId)).id,
    );

    const hiddenEvent = await browser.post(
      `/api/events/${otherEvent.id}/attendees/${otherAttendee.id}/check-in`,
    );
    const mismatchedAttendee = await browser.post(
      `/api/events/${ownedEvent.id}/attendees/${attendeeFromOtherOwnedEvent.id}/check-in`,
    );

    expect(hiddenEvent.status).toBe(404);
    expect(hiddenEvent.body).toEqual({ error: "Event not found" });
    expect(mismatchedAttendee.status).toBe(404);
    expect(mismatchedAttendee.body).toEqual({ error: "Attendee not found" });
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(0);
  });

  it("requires authentication and valid IDs", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const attendee = await addAttendee(event.id);

    const invalidId = await browser.post(
      `/api/events/${event.id}/attendees/not-a-uuid/check-in`,
    );
    const unauthenticated = await request(createApp(testDb.db)).post(
      `/api/events/${event.id}/attendees/${attendee.id}/check-in`,
    );

    expect(invalidId.status).toBe(400);
    expect(unauthenticated.status).toBe(401);
  });
});
