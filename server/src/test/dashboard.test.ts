import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { users } from "../db/schema/users.js";
import { events } from "../db/schema/events.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { createApp } from "../app.js";
import { createTestDb } from "./createTestDb.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const at = (offset: number) => new Date(Date.now() + offset);

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.close();
});

function datesForStatus(
  status: "upcoming" | "ongoing" | "completed" | "cancelled",
) {
  if (status === "ongoing") {
    return { startAt: at(-HOUR), endAt: at(HOUR) };
  }

  if (status === "completed") {
    return { startAt: at(-2 * HOUR), endAt: at(-HOUR) };
  }

  return { startAt: at(DAY), endAt: at(DAY + HOUR) };
}

async function addEvent(
  userId: string,
  name: string,
  status: "upcoming" | "ongoing" | "completed" | "cancelled" = "upcoming",
  startAt?: Date,
) {
  const dates = datesForStatus(status);

  await testDb.db.insert(events).values({
    userId,
    name,
    description: `${name} description`,
    eventType: "physical",
    startAt: startAt ?? dates.startAt,
    endAt: startAt ? new Date(startAt.getTime() + HOUR) : dates.endAt,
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
      at(DAY),
    );
    await addEvent(
      login.body.user.id,
      "Second upcoming event",
      "upcoming",
      at(2 * DAY),
    );
    await addEvent(
      login.body.user.id,
      "Third upcoming event",
      "upcoming",
      at(3 * DAY),
    );
    await addEvent(login.body.user.id, "Ongoing event", "ongoing");
    await addEvent(login.body.user.id, "Completed event", "completed");
    await addEvent(login.body.user.id, "Cancelled event", "cancelled");
    await addEvent(
      otherUser.id,
      "Another user's upcoming event",
      "upcoming",
      at(4 * DAY),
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

  it("returns derived statuses and preserves cancelled events", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");

    await addEvent(
      login.body.user.id,
      "Stored completed, future",
      "completed",
      at(DAY),
    );
    await addEvent(
      login.body.user.id,
      "Stored upcoming, ongoing",
      "upcoming",
      at(-HOUR / 2),
    );
    await addEvent(
      login.body.user.id,
      "Stored upcoming, completed",
      "upcoming",
      at(-2 * HOUR),
    );
    await addEvent(
      login.body.user.id,
      "Cancelled event",
      "cancelled",
      at(-HOUR),
    );

    const res = await browser.get("/api/events");

    expect(res.status).toBe(200);
    expect(
      Object.fromEntries(
        res.body.events.map((event: { name: string; status: string }) => [
          event.name,
          event.status,
        ]),
      ),
    ).toEqual({
      "Stored completed, future": "upcoming",
      "Stored upcoming, ongoing": "ongoing",
      "Stored upcoming, completed": "completed",
      "Cancelled event": "cancelled",
    });
  });

  it("paginates only the current user's events", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    const [otherUser] = await testDb.db.insert(users).values({}).returning();

    await addEvent(
      login.body.user.id,
      "First event",
      "upcoming",
      at(DAY),
    );
    await addEvent(
      login.body.user.id,
      "Second event",
      "upcoming",
      at(2 * DAY),
    );
    await addEvent(
      login.body.user.id,
      "Third event",
      "upcoming",
      at(3 * DAY),
    );
    await addEvent(
      otherUser.id,
      "Another user's event",
      "upcoming",
      at(4 * DAY),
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
