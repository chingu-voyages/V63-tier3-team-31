import request from "supertest";
import { eq } from "drizzle-orm";
import { sessions } from "../db/schema/sessions.js";
import { users } from "../db/schema/users.js";
import { events } from "../db/schema/events.js";
import { attendees } from "../db/schema/attendees.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { createSession } from "../services/session.service.js";
import { createApp } from "../app.js";
import { createTestDb } from "./createTestDb.js";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.close();
});

function sessionCookie(
  res: request.Response,
  name = "session",
): string | undefined {
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  return cookies.find((c) => c.startsWith(`${name}=`));
}

const DAY = 24 * 60 * 60 * 1000;

/** Gives a Host one Event with one Attendee and an activity log entry. */
async function seedEventFor(userId: string) {
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name: "Launch party",
      description: "Product launch",
      eventType: "physical",
      startAt: new Date(Date.now() + DAY),
      endAt: new Date(Date.now() + 2 * DAY),
      expectedAttendance: 50,
      ticketPrice: "0.00",
      currency: "USD",
    })
    .returning();
  const [attendee] = await testDb.db
    .insert(attendees)
    .values({ eventId: event.id, name: "Sam Lee", registrationId: "REG-1" })
    .returning();
  await testDb.db.insert(activityLogs).values({
    userId,
    eventId: event.id,
    attendeeId: attendee.id,
    actionType: "attendee_added",
    message: "Added Sam Lee",
  });
  return { event, attendee };
}

describe("GET /api/auth/me", () => {
  it("returns the signed-in Guest", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");

    const res = await browser.get("/api/auth/me");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: login.body.user });
  });

  it("returns a Registered Host", async () => {
    const [host] = await testDb.db
      .insert(users)
      .values({
        accountType: "registered",
        name: "Anna Smith",
        email: "anna@example.com",
      })
      .returning();
    const { token } = await createSession(testDb.db, host.id);

    const res = await request(createApp(testDb.db))
      .get("/api/auth/me")
      .set("Cookie", `session=${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: host.id,
      accountType: "registered",
      name: "Anna Smith",
      email: "anna@example.com",
      avatarUrl: null,
    });
  });

  it.each([
    ["no cookie", undefined],
    ["a garbage cookie", "session=not-a-real-token"],
  ])("returns 401 with %s", async (_label, cookie) => {
    const req = request(createApp(testDb.db)).get("/api/auth/me");
    const res = await (cookie ? req.set("Cookie", cookie) : req);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Not signed in" });
  });

  it.each([
    ["has expired", { expiresAt: new Date(Date.now() - 1000) }],
    ["was revoked", { revokedAt: new Date() }],
  ])("returns 401 when the Session %s", async (_label, change) => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    await testDb.db
      .update(sessions)
      .set(change)
      .where(eq(sessions.userId, login.body.user.id));

    const res = await browser.get("/api/auth/me");

    expect(res.status).toBe(401);
  });

  it("does not create a Guest", async () => {
    await request(createApp(testDb.db)).get("/api/auth/me");

    expect(await testDb.db.select().from(users)).toHaveLength(0);
  });

  it("slides the Session and re-sends the cookie when it is due for renewal", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    await testDb.db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + 2 * DAY) })
      .where(eq(sessions.userId, login.body.user.id));

    const res = await browser.get("/api/auth/me");

    expect(res.status).toBe(200);
    expect(sessionCookie(res)).toMatch(/Max-Age=604800/);
    const [stored] = await testDb.db.select().from(sessions);
    expect(stored.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);
  });
});

describe("DELETE /api/auth/me", () => {
  it("clears the cookie", async () => {
    const browser = request.agent(createApp(testDb.db));
    await browser.post("/api/auth/guest-login");

    const res = await browser.delete("/api/auth/me");

    expect(res.status).toBe(204);
    const cleared = sessionCookie(res);
    expect(cleared).toMatch(/^session=;/);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(cleared).toMatch(/Path=\//);
    expect(cleared).toMatch(/HttpOnly/i);
  });

  it("Registered Host: revokes the Session but keeps the Host and their data", async () => {
    const [host] = await testDb.db
      .insert(users)
      .values({ accountType: "registered" })
      .returning();
    const { token } = await createSession(testDb.db, host.id);
    const { event } = await seedEventFor(host.id);

    await request(createApp(testDb.db))
      .delete("/api/auth/me")
      .set("Cookie", `session=${token}`);

    const [stored] = await testDb.db.select().from(sessions);
    expect(stored.revokedAt).not.toBeNull();
    expect(await testDb.db.select().from(users)).toHaveLength(1);
    expect(await testDb.db.select().from(events)).toEqual([event]);
    expect(await testDb.db.select().from(attendees)).toHaveLength(1);
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(1);
  });

  it("Guest: deletes the Guest with their Events, Attendees, activity and Sessions", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");
    await seedEventFor(login.body.user.id);

    const res = await browser.delete("/api/auth/me");

    expect(res.status).toBe(204);
    expect(await testDb.db.select().from(users)).toHaveLength(0);
    expect(await testDb.db.select().from(sessions)).toHaveLength(0);
    expect(await testDb.db.select().from(events)).toHaveLength(0);
    expect(await testDb.db.select().from(attendees)).toHaveLength(0);
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(0);
  });

  it("Guest: leaves other Hosts' data alone", async () => {
    const app = createApp(testDb.db);
    const leaving = request.agent(app);
    const staying = request.agent(app);
    const leaver = await leaving.post("/api/auth/guest-login");
    const stayer = await staying.post("/api/auth/guest-login");
    await seedEventFor(leaver.body.user.id);
    const { event, attendee } = await seedEventFor(stayer.body.user.id);

    await leaving.delete("/api/auth/me");

    const [remaining] = await testDb.db.select().from(users);
    expect(remaining.id).toBe(stayer.body.user.id);
    expect(await testDb.db.select().from(events)).toEqual([event]);
    expect(await testDb.db.select().from(attendees)).toEqual([attendee]);
    expect((await staying.get("/api/auth/me")).status).toBe(200);
  });

  it("Guest: is deleted even when their Session has already expired", async () => {
    const app = createApp(testDb.db);
    const login = await request(app).post("/api/auth/guest-login");
    const cookie = sessionCookie(login)!.split(";")[0];
    await testDb.db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) });

    await request(app).delete("/api/auth/me").set("Cookie", cookie);

    expect(await testDb.db.select().from(users)).toHaveLength(0);
  });

  it("makes the old token unusable even if the browser kept it", async () => {
    const app = createApp(testDb.db);
    const login = await request(app).post("/api/auth/guest-login");
    const cookie = sessionCookie(login)!.split(";")[0];

    await request(app).delete("/api/auth/me").set("Cookie", cookie);
    const me = await request(app).get("/api/auth/me").set("Cookie", cookie);
    const relogin = await request(app)
      .post("/api/auth/guest-login")
      .set("Cookie", cookie);

    expect(me.status).toBe(401);
    expect(relogin.status).toBe(201);
    expect(relogin.body.user.id).not.toBe(login.body.user.id);
  });

  it("only ends this browser's Session", async () => {
    const [host] = await testDb.db
      .insert(users)
      .values({ accountType: "registered" })
      .returning();
    const laptop = await createSession(testDb.db, host.id);
    const phone = await createSession(testDb.db, host.id);
    const app = createApp(testDb.db);

    await request(app)
      .delete("/api/auth/me")
      .set("Cookie", `session=${laptop.token}`);
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `session=${phone.token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(host.id);
  });

  it("is idempotent: succeeds with no or an unknown cookie", async () => {
    const app = createApp(testDb.db);

    const none = await request(app).delete("/api/auth/me");
    const garbage = await request(app)
      .delete("/api/auth/me")
      .set("Cookie", "session=nope");

    expect(none.status).toBe(204);
    expect(garbage.status).toBe(204);
  });

  it("clears the __Host- Secure cookie in production", async () => {
    const app = createApp(testDb.db, { secureCookies: true });
    const login = await request(app).post("/api/auth/guest-login");
    const cookie = sessionCookie(login, "__Host-session")!.split(";")[0];

    const res = await request(app).delete("/api/auth/me").set("Cookie", cookie);

    const cleared = sessionCookie(res, "__Host-session");
    expect(cleared).toMatch(/; Secure/i);
    expect(cleared).toMatch(/Path=\//);
  });

  it("reports a JSON error when the database is unavailable", async () => {
    const app = createApp(testDb.db);
    await testDb.close();

    const res = await request(app)
      .delete("/api/auth/me")
      .set("Cookie", "session=abc");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Could not sign out" });
  });
});
