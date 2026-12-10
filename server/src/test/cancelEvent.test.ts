import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { eq } from "drizzle-orm";
import request from "supertest";
import { activityLogs } from "../db/schema/activityLogs.js";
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

const HOUR = 60 * 60 * 1000;
const at = (offset: number) => new Date(Date.now() + offset);
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

async function signedInBrowser() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/guest-login");
  return { browser, userId: login.body.user.id as string };
}

async function addEvent(userId: string, startAt = at(HOUR), endAt = at(2 * HOUR)) {
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name: "Launch party",
      description: "Celebrating our launch.",
      venue: "Town Hall",
      eventType: "physical",
      startAt,
      endAt,
      expectedAttendance: 10,
      ticketPrice: "0.00",
      currency: "USD",
    })
    .returning();
  return event;
}

describe("PATCH /api/events/:id/cancel", () => {
  it("cancels the Host's Event and returns it with the cancelled status", async () => {
    const { browser, userId } = await signedInBrowser();
    const event = await addEvent(userId);

    const res = await browser.patch(`/api/events/${event.id}/cancel`);

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: event.id,
      isCancelled: true,
      status: "cancelled",
    });
    const [stored] = await testDb.db.select().from(events);
    expect(stored.isCancelled).toBe(true);
  });

  it("records the cancellation in the Host's recent activity once", async () => {
    const { browser, userId } = await signedInBrowser();
    const event = await addEvent(userId);

    await browser.patch(`/api/events/${event.id}/cancel`);
    const again = await browser.patch(`/api/events/${event.id}/cancel`);

    expect(again.status).toBe(200);
    expect(again.body.event.status).toBe("cancelled");
    const logs = await testDb.db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.actionType, "event_status_changed"));
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      userId,
      eventId: event.id,
      message: 'Cancelled event "Launch party"',
    });
  });

  it("can cancel an ongoing Event", async () => {
    const { browser, userId } = await signedInBrowser();
    const event = await addEvent(userId, at(-HOUR), at(HOUR));

    const res = await browser.patch(`/api/events/${event.id}/cancel`);

    expect(res.status).toBe(200);
    expect(res.body.event.status).toBe("cancelled");
  });

  it("refuses to cancel an Event that has already ended", async () => {
    const { browser, userId } = await signedInBrowser();
    const event = await addEvent(userId, at(-2 * HOUR), at(-HOUR));

    const res = await browser.patch(`/api/events/${event.id}/cancel`);

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "A completed event cannot be cancelled" });
    const [stored] = await testDb.db.select().from(events);
    expect(stored.isCancelled).toBe(false);
  });

  it("answers 404 for an unknown Event or another Host's Event", async () => {
    const { browser } = await signedInBrowser();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const otherEvent = await addEvent(otherUser.id);

    const unknown = await browser.patch(`/api/events/${UNKNOWN_ID}/cancel`);
    const other = await browser.patch(`/api/events/${otherEvent.id}/cancel`);

    expect(unknown.status).toBe(404);
    expect(other.status).toBe(404);
    const [stored] = await testDb.db.select().from(events);
    expect(stored.isCancelled).toBe(false);
  });

  it("rejects a malformed id and unauthenticated requests", async () => {
    const { browser, userId } = await signedInBrowser();
    const event = await addEvent(userId);

    const malformed = await browser.patch("/api/events/not-a-uuid/cancel");
    const anonymous = await request(createApp(testDb.db)).patch(
      `/api/events/${event.id}/cancel`,
    );

    expect(malformed.status).toBe(400);
    expect(anonymous.status).toBe(401);
  });
});
