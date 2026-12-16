import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { activityLogs } from "../db/schema/activityLogs.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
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

const validEvent = {
  name: "Launch party",
  venue: "Town Hall, 1 Main St",
  startAt: "2026-12-10T18:00:00.000Z",
  endAt: "2026-12-10T21:00:00.000Z",
  expectedAttendance: 120,
  ticketPrice: 15.5,
  description: "Celebrating our product launch with the community.",
  imageUrl: "https://example.com/launch.png",
};

async function signedInBrowser() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/guest-login");
  return { browser, userId: login.body.user.id as string };
}

async function hostWithEvent() {
  const host = await signedInBrowser();
  const created = await host.browser.post("/api/events").send(validEvent);
  return { ...host, eventId: created.body.event.id as string };
}

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

describe("DELETE /api/events/:id", () => {
  it("deletes the signed-in Host's Event and answers 204", async () => {
    const { browser, eventId } = await hostWithEvent();

    const res = await browser.delete(`/api/events/${eventId}`);

    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    expect(await testDb.db.select().from(events)).toHaveLength(0);
  });

  it("removes the Event's Attendees with it", async () => {
    const { browser, eventId } = await hostWithEvent();
    await testDb.db
      .insert(attendees)
      .values({ eventId, name: "Ada", registrationId: "REG-1" });

    await browser.delete(`/api/events/${eventId}`);

    expect(await testDb.db.select().from(attendees)).toHaveLength(0);
  });

  it("keeps the Host's activity log, detached from the deleted Event", async () => {
    const { browser, eventId } = await hostWithEvent();

    await browser.delete(`/api/events/${eventId}`);

    const logs = await testDb.db.select().from(activityLogs);
    expect(logs).toHaveLength(2);
    expect(logs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionType: "event_created",
          eventId: null,
        }),
        expect.objectContaining({
          actionType: "event_removed",
          eventId: null,
          message: 'Deleted event "Launch party"',
        }),
      ]),
    );
  });

  it("disappears from the dashboard", async () => {
    const { browser, eventId } = await hostWithEvent();

    await browser.delete(`/api/events/${eventId}`);
    const eventList = await browser.get("/api/events?status=upcoming");

    expect(eventList.body.events).toEqual([]);
  });

  it("returns 404 for another Host's Event and leaves it in place", async () => {
    const { eventId } = await hostWithEvent();
    const { browser: otherHost } = await signedInBrowser();

    const res = await otherHost.delete(`/api/events/${eventId}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Event not found" });
    expect(await testDb.db.select().from(events)).toHaveLength(1);
  });

  it("returns 404 for an unknown Event", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser.delete(`/api/events/${UNKNOWN_ID}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 when the Event was already deleted", async () => {
    const { browser, eventId } = await hostWithEvent();
    await browser.delete(`/api/events/${eventId}`);

    const res = await browser.delete(`/api/events/${eventId}`);

    expect(res.status).toBe(404);
  });

  it("returns 404, not a database error, for a malformed id", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser.delete("/api/events/not-a-uuid");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Event not found" });
  });

  it("returns 401 without a Session cookie", async () => {
    const { eventId } = await hostWithEvent();

    const res = await request(createApp(testDb.db)).delete(`/api/events/${eventId}`);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Not signed in" });
    expect(await testDb.db.select().from(events)).toHaveLength(1);
  });
});
