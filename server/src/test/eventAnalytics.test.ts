import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { attendees } from "../db/schema/attendees.js";
import { analyticsReports } from "../db/schema/analyticsReports.js";
import { events } from "../db/schema/events.js";
import { users } from "../db/schema/users.js";
import { createApp } from "../app.js";
import { loadEventAnalyticsMetrics } from "../services/eventAnalytics.service.js";
import { createTestDb } from "./createTestDb.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

const NOW = new Date("2026-12-15T12:00:00.000Z");
const FIRST_CHECK_IN = new Date("2026-12-10T18:00:00.000Z");
const SECOND_CHECK_IN = new Date("2026-12-10T18:20:00.000Z");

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
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name: "Analytics Test Event",
      description: "Event description",
      eventType: "physical",
      startAt: new Date("2026-12-10T17:00:00.000Z"),
      endAt: new Date("2026-12-10T20:00:00.000Z"),
      expectedAttendance: 8,
      ticketPrice: "12.50",
      currency: "USD",
      ...values,
    })
    .returning();
  return event;
}

async function signIn() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/register").send({
    email: `${randomUUID()}@example.com`,
    password: "correct horse battery",
  });
  return { browser, userId: login.body.user.id as string };
}

async function addSampleAttendees(eventId: string) {
  return testDb.db.insert(attendees).values([
    {
      eventId,
      name: "Checked In Referral",
      email: "referral@example.com",
      promotionalSource: "Referral",
      registrationId: "REG-001",
      checkedIn: true,
      checkedInAt: FIRST_CHECK_IN,
    },
    {
      eventId,
      name: "Checked In Website",
      email: "website@example.com",
      promotionalSource: "Website",
      registrationId: "REG-002",
      checkedIn: true,
      checkedInAt: SECOND_CHECK_IN,
    },
    {
      eventId,
      name: "No Source One",
      email: "no-source-one@example.com",
      registrationId: "REG-003",
    },
    {
      eventId,
      name: "No Source Two",
      email: "no-source-two@example.com",
      registrationId: "REG-004",
    },
  ]);
}

describe("loadEventAnalyticsMetrics", () => {
  it("calculates attendee rates, average check-in time, and source breakdown from records", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addSampleAttendees(event.id);

    const result = await loadEventAnalyticsMetrics(
      testDb.db,
      userId,
      event.id,
      NOW,
    );

    expect(result).toEqual({
      event: {
        id: event.id,
        name: event.name,
        startAt: event.startAt.toISOString(),
        endAt: event.endAt.toISOString(),
        currency: event.currency,
        ticketPrice: event.ticketPrice,
      },
      registeredAttendees: 4,
      expectedAttendees: 8,
      checkedInAttendees: 2,
      ticketRevenue: "50.00",
      attendanceRate: 50,
      noShowRate: 50,
      noShowRateFinalized: true,
      averageCheckInTime: "2026-12-10T18:10:00.000Z",
      promotionalSourceBreakdown: expect.arrayContaining([
        { source: "Referral", attendeeCount: 1, percentage: 25 },
        { source: "Website", attendeeCount: 1, percentage: 25 },
        { source: "Not Provided", attendeeCount: 2, percentage: 50 },
      ]),
    });
  });

  it("does not finalize no-show rate before an event ends", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId, {
      endAt: new Date("2026-12-20T20:00:00.000Z"),
    });
    await addSampleAttendees(event.id);

    const result = await loadEventAnalyticsMetrics(
      testDb.db,
      userId,
      event.id,
      NOW,
    );

    expect(result?.noShowRate).toBeNull();
    expect(result?.noShowRateFinalized).toBe(false);
    expect(result?.attendanceRate).toBe(50);
  });

  it("returns null rates and average time when the event has no attendees", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);

    const result = await loadEventAnalyticsMetrics(
      testDb.db,
      userId,
      event.id,
      NOW,
    );

    expect(result).toEqual(
      expect.objectContaining({
        registeredAttendees: 0,
        checkedInAttendees: 0,
        ticketRevenue: "0.00",
        attendanceRate: null,
        noShowRate: null,
        averageCheckInTime: null,
        promotionalSourceBreakdown: [],
      }),
    );
  });

  it("does not return metrics for events not owned by the requesting host", async () => {
    const { userId: ownerId } = await signIn();
    const { userId: otherUserId } = await signIn();
    const event = await addEvent(ownerId);

    await expect(
      loadEventAnalyticsMetrics(testDb.db, otherUserId, event.id, NOW),
    ).resolves.toBeNull();
  });
});

describe("GET /api/events/:eventId/analytics/report", () => {
  it("returns a saved report to its owner", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    const metrics = await loadEventAnalyticsMetrics(
      testDb.db,
      userId,
      event.id,
      NOW,
    );
    if (!metrics) throw new Error("Expected analytics metrics for event");
    await testDb.db.insert(analyticsReports).values({
      userId,
      eventId: event.id,
      metrics,
      summary: "Generated analytics summary",
      insights: ["Attendance exceeded expectations."],
      recommendations: ["Continue promoting the event."],
    });

    const response = await browser.get(
      `/api/events/${event.id}/analytics/report`,
    );

    expect(response.status).toBe(200);
    expect(response.body.report).toMatchObject({
      eventId: event.id,
      userId,
      summary: "Generated analytics summary",
      insights: ["Attendance exceeded expectations."],
      recommendations: ["Continue promoting the event."],
    });
  });

  it("returns 404 for missing reports and events owned by another host", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const missing = await browser.get(
      `/api/events/${event.id}/analytics/report`,
    );
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: "Analytics report not found" });

    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const otherEvent = await addEvent(otherUser.id);
    const hidden = await browser.get(
      `/api/events/${otherEvent.id}/analytics/report`,
    );

    expect(hidden.status).toBe(404);
    expect(hidden.body).toEqual({ error: "Event not found" });
  });

  it("requires authentication", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    const response = await request(createApp(testDb.db)).get(
      `/api/events/${event.id}/analytics/report`,
    );

    expect(response.status).toBe(401);
  });
});

describe("removed analytics endpoints", () => {
  it("does not expose standalone metrics or report-save routes", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const metrics = await browser.get(
      `/api/events/${event.id}/analytics/metrics`,
    );
    const saveReport = await browser
      .post(`/api/events/${event.id}/analytics/report`)
      .send({
        summary: "Unused endpoint",
        insights: ["Not served"],
        recommendations: ["Not served"],
      });

    expect(metrics.status).toBe(404);
    expect(saveReport.status).toBe(404);
  });
});
