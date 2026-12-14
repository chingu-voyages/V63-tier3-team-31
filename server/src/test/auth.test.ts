import request from "supertest";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { sessions } from "../db/schema/sessions.js";
import { users } from "../db/schema/users.js";
import { events } from "../db/schema/events.js";
import { attendees } from "../db/schema/attendees.js";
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

const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = "correct horse battery";

function sessionCookie(res: request.Response): string | undefined {
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  return cookies.find((c) => c.startsWith("session="));
}

/** Gives a Host one Event with one Attendee and an activity log entry. */
async function seedEventFor(userId: string, name = "Launch party") {
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name,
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

async function registerFresh(app: ReturnType<typeof createApp>, email = "anna@example.com") {
  const browser = request.agent(app);
  const res = await browser.post("/api/auth/register").send({ email, password: PASSWORD, name: "Anna" });
  return { browser, res };
}

describe("POST /api/auth/register", () => {
  it("creates a Registered Host and signs them in when the browser has no Session", async () => {
    const { browser, res } = await registerFresh(createApp(testDb.db));

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: { id: expect.any(String), accountType: "registered", name: "Anna", email: "anna@example.com", avatarUrl: null },
      upgraded: false,
    });
    expect(sessionCookie(res)).toMatch(/HttpOnly/i);

    const me = await browser.get("/api/auth/me");
    expect(me.body.user.id).toBe(res.body.user.id);
  });

  it("never stores or returns the raw password", async () => {
    const { res } = await registerFresh(createApp(testDb.db));

    const [stored] = await testDb.db.select().from(users);
    expect(stored.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(stored)).not.toContain(PASSWORD);
    expect(JSON.stringify(res.body)).not.toContain("password");
  });

  it("Upgrade: keeps the Guest's id, Events, Attendees and activity", async () => {
    const browser = request.agent(createApp(testDb.db));
    const guest = await browser.post("/api/auth/guest-login");
    const { event, attendee } = await seedEventFor(guest.body.user.id);

    const res = await browser
      .post("/api/auth/register")
      .send({ email: "  Anna@Example.com ", password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: guest.body.user.id, accountType: "registered", name: null, email: "anna@example.com", avatarUrl: null },
      upgraded: true,
    });
    expect(await testDb.db.select().from(users)).toHaveLength(1);
    const [storedEvent] = await testDb.db.select().from(events);
    expect(storedEvent.id).toBe(event.id);
    expect(storedEvent.userId).toBe(guest.body.user.id);
    expect(await testDb.db.select().from(attendees)).toEqual([attendee]);
    expect(await testDb.db.select().from(activityLogs)).toHaveLength(1);

    const me = await browser.get("/api/auth/me");
    expect(me.body.user.accountType).toBe("registered");
  });

  it("Upgrade: rotates the session token and revokes the Guest's old one", async () => {
    const app = createApp(testDb.db);
    const guest = await request(app).post("/api/auth/guest-login");
    const guestCookie = sessionCookie(guest)!.split(";")[0];

    const res = await request(app)
      .post("/api/auth/register")
      .set("Cookie", guestCookie)
      .send({ email: "anna@example.com", password: PASSWORD });

    const newCookie = sessionCookie(res)!.split(";")[0];
    expect(newCookie).not.toBe(guestCookie);
    expect((await request(app).get("/api/auth/me").set("Cookie", guestCookie)).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Cookie", newCookie)).status).toBe(200);
  });

  it("an upgraded Host keeps their data after signing out", async () => {
    const browser = request.agent(createApp(testDb.db));
    const guest = await browser.post("/api/auth/guest-login");
    await seedEventFor(guest.body.user.id);
    await browser.post("/api/auth/register").send({ email: "anna@example.com", password: PASSWORD });

    await browser.delete("/api/auth/me");

    expect(await testDb.db.select().from(users)).toHaveLength(1);
    expect(await testDb.db.select().from(events)).toHaveLength(1);
  });

  it("rejects an email that is already registered, without touching the Guest", async () => {
    const app = createApp(testDb.db);
    await registerFresh(app);
    const browser = request.agent(app);
    const guest = await browser.post("/api/auth/guest-login");

    const res = await browser
      .post("/api/auth/register")
      .send({ email: "ANNA@example.com", password: PASSWORD });

    expect(res.status).toBe(409);
    expect(res.body.fields.email).toMatch(/already exists/);
    const [stillGuest] = await testDb.db.select().from(users).where(eq(users.id, guest.body.user.id));
    expect(stillGuest.accountType).toBe("guest");
  });

  it("returns 409 when the browser is already a Registered Host", async () => {
    const { browser } = await registerFresh(createApp(testDb.db));

    const res = await browser.post("/api/auth/register").send({ email: "other@example.com", password: PASSWORD });

    expect(res.status).toBe(409);
    expect(await testDb.db.select().from(users)).toHaveLength(1);
  });

  it.each([
    [{}, ["email", "password"]],
    [{ email: "not-an-email", password: PASSWORD }, ["email"]],
    [{ email: "a@b.co", password: "short" }, ["password"]],
    [{ email: "a@b.co", password: "x".repeat(129) }, ["password"]],
    [{ email: "a@b.co", password: PASSWORD, name: 42 }, ["name"]],
  ])("returns 400 with field errors for %j", async (body, fields) => {
    const res = await request(createApp(testDb.db)).post("/api/auth/register").send(body);

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(fields);
    expect(await testDb.db.select().from(users)).toHaveLength(0);
  });
});

describe("POST /api/auth/login", () => {
  it("signs a Registered Host in with the right password", async () => {
    const app = createApp(testDb.db);
    const { res: registered } = await registerFresh(app);
    const browser = request.agent(app);

    const res = await browser.post("/api/auth/login").send({ email: "Anna@Example.com", password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: registered.body.user, merged: false });
    expect((await browser.get("/api/auth/me")).body.user.id).toBe(registered.body.user.id);
  });

  it.each([
    ["a wrong password", "anna@example.com", "wrong password!"],
    ["an unknown email", "nobody@example.com", PASSWORD],
  ])("returns the same 401 for %s", async (_label, email, password) => {
    const app = createApp(testDb.db);
    await registerFresh(app);

    const res = await request(app).post("/api/auth/login").send({ email, password });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Invalid email or password" });
    expect(sessionCookie(res)).toBeUndefined();
  });

  it("returns 400 when fields are missing", async () => {
    const res = await request(createApp(testDb.db)).post("/api/auth/login").send({ email: "" });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(["email", "password"]);
  });

  it("moves a Guest's Events, Attendees and activity into the account, then deletes the Guest", async () => {
    const app = createApp(testDb.db);
    const { res: registered } = await registerFresh(app);
    const hostId = registered.body.user.id;
    await seedEventFor(hostId, "Host event");

    const browser = request.agent(app);
    const guest = await browser.post("/api/auth/guest-login");
    const { event: guestEvent, attendee } = await seedEventFor(guest.body.user.id, "Guest event");

    const res = await browser.post("/api/auth/login").send({ email: "anna@example.com", password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.merged).toBe(true);
    const remainingUsers = await testDb.db.select().from(users);
    expect(remainingUsers.map((u) => u.id)).toEqual([hostId]);
    const allEvents = await testDb.db.select().from(events);
    expect(allEvents).toHaveLength(2);
    expect(allEvents.every((e) => e.userId === hostId)).toBe(true);
    expect(allEvents.map((e) => e.id)).toContain(guestEvent.id);
    expect(await testDb.db.select().from(attendees)).toContainEqual(attendee);
    const logs = await testDb.db.select().from(activityLogs);
    expect(logs).toHaveLength(2);
    expect(logs.every((l) => l.userId === hostId)).toBe(true);
    expect(await testDb.db.select().from(sessions).where(eq(sessions.userId, guest.body.user.id))).toHaveLength(0);

    const list = await browser.get("/api/events");
    expect(list.status).toBe(200);
  });

  it("does not merge anything when a failed login comes from a Guest", async () => {
    const app = createApp(testDb.db);
    await registerFresh(app);
    const browser = request.agent(app);
    const guest = await browser.post("/api/auth/guest-login");
    await seedEventFor(guest.body.user.id);

    await browser.post("/api/auth/login").send({ email: "anna@example.com", password: "wrong password!" });

    const [event] = await testDb.db.select().from(events);
    expect(event.userId).toBe(guest.body.user.id);
    expect((await browser.get("/api/auth/me")).body.user.id).toBe(guest.body.user.id);
  });

  it("switching from one Registered Host to another keeps both accounts' data apart", async () => {
    const app = createApp(testDb.db);
    const { browser, res: first } = await registerFresh(app, "first@example.com");
    await seedEventFor(first.body.user.id);
    await registerFresh(app, "second@example.com");

    const res = await browser.post("/api/auth/login").send({ email: "second@example.com", password: PASSWORD });

    expect(res.body.merged).toBe(false);
    const [event] = await testDb.db.select().from(events);
    expect(event.userId).toBe(first.body.user.id);
  });
});
