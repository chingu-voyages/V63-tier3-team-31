import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { users } from "../db/schema/users.js";
import { events } from "../db/schema/events.js";
import { activityLogs } from "../db/schema/activityLogs.js";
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

async function addEvent(
  userId: string,
  name: string,
  status: "upcoming" | "ongoing" | "completed" | "cancelled" = "upcoming",
  startAt = new Date("2026-12-10T18:00:00.000Z"),
) {
  await testDb.db.insert(events).values({
    userId,
    name,
    description: `${name} description`,
    eventType: "physical",
    startAt,
    endAt: new Date(startAt.getTime() + 3 * 60 * 60 * 1000),
    expectedAttendance: 50,
    ticketPrice: "0.00",
    currency: "USD",
    status,
  });
}

async function addActivity(userId: string, message: string, createdAt: Date) {
  await testDb.db.insert(activityLogs).values({
    userId,
    actionType: "event_created",
    message,
    createdAt,
  });
}

describe("GET /api/dashboard", () => {
  it("returns zero when the current user has no events", async () => {
    const browser = request.agent(createApp(testDb.db));
    await browser.post("/api/auth/guest-login");

    const res = await browser.get("/api/dashboard");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalEvents: 0,
      ongoingEvents: 0,
      upcomingEvents: 0,
      completedEvents: 0,
      upcomingEventsList: [],
      recentActivities: [],
    });
  });

  it("returns the complete summary, upcoming events, and recent activities for the current user", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    const [otherUser] = await testDb.db.insert(users).values({}).returning();

    await addEvent(
      login.body.user.id,
      "First upcoming event",
      "upcoming",
      new Date("2026-12-10T18:00:00.000Z"),
    );
    await addEvent(
      login.body.user.id,
      "Second upcoming event",
      "upcoming",
      new Date("2026-12-11T18:00:00.000Z"),
    );
    await addEvent(
      login.body.user.id,
      "Third upcoming event",
      "upcoming",
      new Date("2026-12-12T18:00:00.000Z"),
    );
    await addEvent(login.body.user.id, "Ongoing event", "ongoing");
    await addEvent(login.body.user.id, "Completed event", "completed");
    await addEvent(login.body.user.id, "Cancelled event", "cancelled");
    await addEvent(
      otherUser.id,
      "Another user's upcoming event",
      "upcoming",
      new Date("2026-12-09T18:00:00.000Z"),
    );

    for (let day = 1; day <= 6; day += 1) {
      await addActivity(
        login.body.user.id,
        `Activity ${day}`,
        new Date(`2026-12-0${day}T10:00:00.000Z`),
      );
    }
    await addActivity(
      otherUser.id,
      "Another user's activity",
      new Date("2026-12-07T10:00:00.000Z"),
    );

    const res = await browser.get("/api/dashboard");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalEvents: 6,
      ongoingEvents: 1,
      upcomingEvents: 3,
      completedEvents: 1,
      upcomingEventsList: [
        expect.objectContaining({
          name: "First upcoming event",
          userId: login.body.user.id,
          status: "upcoming",
        }),
        expect.objectContaining({
          name: "Second upcoming event",
          userId: login.body.user.id,
          status: "upcoming",
        }),
      ],
      recentActivities: [
        expect.objectContaining({
          message: "Activity 6",
          userId: login.body.user.id,
        }),
        expect.objectContaining({
          message: "Activity 5",
          userId: login.body.user.id,
        }),
        expect.objectContaining({
          message: "Activity 4",
          userId: login.body.user.id,
        }),
        expect.objectContaining({
          message: "Activity 3",
          userId: login.body.user.id,
        }),
        expect.objectContaining({
          message: "Activity 2",
          userId: login.body.user.id,
        }),
      ],
    });
  });

  it("requires a valid session", async () => {
    const res = await request(createApp(testDb.db)).get("/api/dashboard");

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Not signed in" });
  });
});

describe("GET /api/events/summary", () => {
  it("returns zero when the current user has no events", async () => {
    const browser = request.agent(createApp(testDb.db));
    await browser.post("/api/auth/guest-login");

    const res = await browser.get("/api/events/summary");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalEvents: 0,
      ongoingEvents: 0,
      upcomingEvents: 0,
      completedEvents: 0,
    });
  });

  it("counts only the current user's events by status", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    const [otherUser] = await testDb.db.insert(users).values({}).returning();

    await addEvent(login.body.user.id, "Upcoming event");
    await addEvent(login.body.user.id, "Ongoing event", "ongoing");
    await addEvent(login.body.user.id, "Completed event", "completed");
    await addEvent(login.body.user.id, "Cancelled event", "cancelled");
    await addEvent(otherUser.id, "Another user's event", "ongoing");

    const res = await browser.get("/api/events/summary");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalEvents: 4,
      ongoingEvents: 1,
      upcomingEvents: 1,
      completedEvents: 1,
    });
  });

  it("requires a valid session", async () => {
    const res = await request(createApp(testDb.db)).get("/api/events/summary");

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Not signed in" });
  });
});

describe("GET /api/events", () => {
  it("filters by ongoing or upcoming status for the current user", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    const [otherUser] = await testDb.db.insert(users).values({}).returning();

    await addEvent(login.body.user.id, "Ongoing event", "ongoing");
    await addEvent(login.body.user.id, "Upcoming event", "upcoming");
    await addEvent(login.body.user.id, "Completed event", "completed");
    await addEvent(otherUser.id, "Another user's ongoing event", "ongoing");

    const ongoing = await browser.get("/api/events?status=ongoing");
    const upcoming = await browser.get("/api/events?status=upcoming");

    expect(ongoing.status).toBe(200);
    expect(
      ongoing.body.events.map((event: { name: string }) => event.name),
    ).toEqual(["Ongoing event"]);
    expect(ongoing.body.pagination.totalItems).toBe(1);

    expect(upcoming.status).toBe(200);
    expect(
      upcoming.body.events.map((event: { name: string }) => event.name),
    ).toEqual(["Upcoming event"]);
    expect(upcoming.body.pagination.totalItems).toBe(1);
  });

  it("paginates only the current user's events", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    const [otherUser] = await testDb.db.insert(users).values({}).returning();

    await addEvent(
      login.body.user.id,
      "First event",
      "upcoming",
      new Date("2026-12-10T18:00:00.000Z"),
    );
    await addEvent(
      login.body.user.id,
      "Second event",
      "upcoming",
      new Date("2026-12-11T18:00:00.000Z"),
    );
    await addEvent(
      login.body.user.id,
      "Third event",
      "upcoming",
      new Date("2026-12-12T18:00:00.000Z"),
    );
    await addEvent(
      otherUser.id,
      "Another user's event",
      "upcoming",
      new Date("2026-12-09T18:00:00.000Z"),
    );

    const res = await browser.get("/api/events?page=2&limit=2");

    expect(res.status).toBe(200);
    expect(
      res.body.events.map((event: { name: string }) => event.name),
    ).toEqual(["Third event"]);
    expect(res.body.pagination).toEqual({
      page: 2,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  describe("GET /api/recent-activities", () => {
    it("returns the current user's activities with pagination", async () => {
      const browser = request.agent(createApp(testDb.db));
      const login = await browser.post("/api/auth/guest-login");
      const [otherUser] = await testDb.db.insert(users).values({}).returning();

      await addActivity(
        login.body.user.id,
        "Oldest activity",
        new Date("2026-12-01T10:00:00.000Z"),
      );
      await addActivity(
        login.body.user.id,
        "Middle activity",
        new Date("2026-12-02T10:00:00.000Z"),
      );
      await addActivity(
        login.body.user.id,
        "Newest activity",
        new Date("2026-12-03T10:00:00.000Z"),
      );
      await addActivity(
        otherUser.id,
        "Another user's activity",
        new Date("2026-12-04T10:00:00.000Z"),
      );

      const res = await browser.get("/api/recent-activities?page=2&limit=2");

      expect(res.status).toBe(200);
      expect(
        res.body.activities.map((activity: { message: string }) => activity.message),
      ).toEqual(["Oldest activity"]);
      expect(res.body.pagination).toEqual({
        page: 2,
        limit: 2,
        totalItems: 3,
        totalPages: 2,
      });
    });

    it("returns an empty list when the current user has no activities", async () => {
      const browser = request.agent(createApp(testDb.db));
      await browser.post("/api/auth/guest-login");

      const res = await browser.get("/api/recent-activities");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        activities: [],
        pagination: {
          page: 1,
          limit: 10,
          totalItems: 0,
          totalPages: 0,
        },
      });
    });

    it("requires a valid session", async () => {
      const res = await request(createApp(testDb.db)).get("/api/recent-activities");

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: "Not signed in" });
    });
  });

  it("requires a valid session", async () => {
    const res = await request(createApp(testDb.db)).get("/api/events");

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Not signed in" });
  });
});
