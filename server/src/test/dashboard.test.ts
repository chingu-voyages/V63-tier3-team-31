import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { users } from "../db/schema/users.js";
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

async function addEvent(userId: string, name: string) {
  await testDb.db.insert(events).values({
    userId,
    name,
    description: `${name} description`,
    eventType: "physical",
    startAt: new Date("2026-12-10T18:00:00.000Z"),
    endAt: new Date("2026-12-10T21:00:00.000Z"),
    expectedAttendance: 50,
    ticketPrice: "0.00",
    currency: "USD",
  });
}

describe("GET /api/dashboard", () => {
  it("returns zero when the current user has no events", async () => {
    const browser = request.agent(createApp(testDb.db));
    await browser.post("/api/auth/guest-login");

    const res = await browser.get("/api/dashboard");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ totalEvents: 0 });
  });

  it("counts only events belonging to the current user", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    const [otherUser] = await testDb.db.insert(users).values({}).returning();

    await addEvent(login.body.user.id, "First event");
    await addEvent(login.body.user.id, "Second event");
    await addEvent(otherUser.id, "Another user's event");

    const res = await browser.get("/api/dashboard");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ totalEvents: 2 });
  });

  it("requires a valid session", async () => {
    const res = await request(createApp(testDb.db)).get("/api/dashboard");

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Not signed in" });
  });
});
