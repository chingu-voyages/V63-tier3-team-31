import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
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
  const login = await browser.post("/api/auth/guest-login");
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
      },
      registeredAttendees: 4,
      expectedAttendees: 8,
      checkedInAttendees: 2,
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

describe("GET /api/events/:eventId/analytics/metrics", () => {
  it("returns deterministic event metrics to the owner", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    await addSampleAttendees(event.id);

    const response = await browser.get(
      `/api/events/${event.id}/analytics/metrics`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        event: expect.objectContaining({
          id: event.id,
          name: event.name,
          currency: "USD",
        }),
        registeredAttendees: 4,
        expectedAttendees: 8,
        checkedInAttendees: 2,
        attendanceRate: 50,
        noShowRateFinalized: true,
        averageCheckInTime: "2026-12-10T18:10:00.000Z",
      }),
    );
    expect(response.body.promotionalSourceBreakdown).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: "Referral", attendeeCount: 1 }),
        expect.objectContaining({ source: "Website", attendeeCount: 1 }),
        expect.objectContaining({ source: "Not Provided", attendeeCount: 2 }),
      ]),
    );
  });

  it("hides another host's event and requires authentication", async () => {
    const { browser } = await signIn();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const event = await addEvent(otherUser.id);

    const hidden = await browser.get(
      `/api/events/${event.id}/analytics/metrics`,
    );
    const unauthenticated = await request(createApp(testDb.db)).get(
      `/api/events/${event.id}/analytics/metrics`,
    );
    const invalidId = await browser.get(
      "/api/events/not-a-uuid/analytics/metrics",
    );

    expect(hidden.status).toBe(404);
    expect(hidden.body).toEqual({ error: "Event not found" });
    expect(unauthenticated.status).toBe(401);
    expect(invalidId.status).toBe(400);
  });
});

describe("saved event analytics reports", () => {
  const content = {
    summary: "The event performed well overall.",
    insights: ["More than half of registrants checked in."],
    recommendations: ["Promote referral registration for the next event."],
  };

  it("saves and retrieves an owner-scoped report with deterministic metrics", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);
    await addSampleAttendees(event.id);

    const saved = await browser
      .post(`/api/events/${event.id}/analytics/report`)
      .send(content);

    expect(saved.status).toBe(200);
    expect(saved.body.report).toEqual(
      expect.objectContaining({
        eventId: event.id,
        userId,
        generatedAt: expect.any(String),
        summary: content.summary,
        insights: content.insights,
        recommendations: content.recommendations,
        metrics: expect.objectContaining({
          registeredAttendees: 4,
          expectedAttendees: 8,
          checkedInAttendees: 2,
          attendanceRate: 50,
          noShowRate: 50,
          noShowRateFinalized: true,
          averageCheckInTime: "2026-12-10T18:10:00.000Z",
        }),
      }),
    );

    const retrieved = await browser.get(
      `/api/events/${event.id}/analytics/report`,
    );
    expect(retrieved.status).toBe(200);
    expect(retrieved.body.report).toEqual(saved.body.report);
  });

  it("regenerating a report replaces it instead of creating duplicates", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    await browser
      .post(`/api/events/${event.id}/analytics/report`)
      .send(content);
    await browser
      .post(`/api/events/${event.id}/analytics/report`)
      .send({
        summary: "Updated analysis.",
        insights: ["Updated insight."],
        recommendations: ["Updated recommendation."],
      });

    const retrieved = await browser.get(
      `/api/events/${event.id}/analytics/report`,
    );
    expect(retrieved.status).toBe(200);
    expect(retrieved.body.report.summary).toBe("Updated analysis.");

    const reports = await testDb.db.select().from(analyticsReports);
    expect(reports).toHaveLength(1);
  });

  it("validates AI summary, insights, and recommendations", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const missingSummary = await browser
      .post(`/api/events/${event.id}/analytics/report`)
      .send({ insights: ["One insight"], recommendations: ["One action"] });
    expect(missingSummary.status).toBe(400);
    expect(missingSummary.body).toEqual({ error: "Summary is required" });

    const invalidInsights = await browser
      .post(`/api/events/${event.id}/analytics/report`)
      .send({
        summary: "Valid summary",
        insights: [],
        recommendations: ["One action"],
      });
    expect(invalidInsights.status).toBe(400);
    expect(invalidInsights.body.error).toContain("Insights");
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
    const hiddenSave = await browser
      .post(`/api/events/${otherEvent.id}/analytics/report`)
      .send(content);

    expect(hidden.status).toBe(404);
    expect(hidden.body).toEqual({ error: "Event not found" });
    expect(hiddenSave.status).toBe(404);

    const invalidId = await browser.post(
      "/api/events/not-a-uuid/analytics/report",
    );
    expect(invalidId.status).toBe(400);
  });

  it("requires authentication to save or retrieve reports", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);

    const unauthenticatedApp = request(createApp(testDb.db));
    const save = await unauthenticatedApp
      .post(`/api/events/${event.id}/analytics/report`)
      .send(content);
    const retrieve = await unauthenticatedApp.get(
      `/api/events/${event.id}/analytics/report`,
    );

    expect(save.status).toBe(401);
    expect(retrieve.status).toBe(401);
  });
});
