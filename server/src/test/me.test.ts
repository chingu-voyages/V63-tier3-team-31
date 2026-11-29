import request from "supertest";
import { eq } from "drizzle-orm";
import { sessions } from "../db/schema/sessions.js";
import { users } from "../db/schema/users.js";
import { createSession } from "../services/session.service.js";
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

function sessionCookie(res: request.Response, name = "session"): string | undefined {
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  return cookies.find((c) => c.startsWith(`${name}=`));
}

const DAY = 24 * 60 * 60 * 1000;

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
      .values({ accountType: "registered", name: "Anna Smith", email: "anna@example.com" })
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
    await testDb.db.update(sessions).set(change).where(eq(sessions.userId, login.body.user.id));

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
  it("signs out: revokes the Session and clears the cookie", async () => {
    const browser = request.agent(createApp(testDb.db));
    const login = await browser.post("/api/auth/guest-login");

    const res = await browser.delete("/api/auth/me");

    expect(res.status).toBe(204);
    const cleared = sessionCookie(res);
    expect(cleared).toMatch(/^session=;/);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(cleared).toMatch(/Path=\//);
    expect(cleared).toMatch(/HttpOnly/i);

    const [stored] = await testDb.db.select().from(sessions);
    expect(stored.revokedAt).not.toBeNull();

    // The Host and their data stay; only the Session ends.
    const [host] = await testDb.db.select().from(users);
    expect(host.id).toBe(login.body.user.id);
  });

  it("makes the old token unusable even if the browser kept it", async () => {
    const app = createApp(testDb.db);
    const login = await request(app).post("/api/auth/guest-login");
    const cookie = sessionCookie(login)!.split(";")[0];

    await request(app).delete("/api/auth/me").set("Cookie", cookie);
    const me = await request(app).get("/api/auth/me").set("Cookie", cookie);
    const relogin = await request(app).post("/api/auth/guest-login").set("Cookie", cookie);

    expect(me.status).toBe(401);
    expect(relogin.status).toBe(201);
    expect(relogin.body.user.id).not.toBe(login.body.user.id);
  });

  it("only ends this browser's Session", async () => {
    const [host] = await testDb.db.insert(users).values({ accountType: "registered" }).returning();
    const laptop = await createSession(testDb.db, host.id);
    const phone = await createSession(testDb.db, host.id);
    const app = createApp(testDb.db);

    await request(app).delete("/api/auth/me").set("Cookie", `session=${laptop.token}`);
    const res = await request(app).get("/api/auth/me").set("Cookie", `session=${phone.token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(host.id);
  });

  it("is idempotent: succeeds with no or an unknown cookie", async () => {
    const app = createApp(testDb.db);

    const none = await request(app).delete("/api/auth/me");
    const garbage = await request(app).delete("/api/auth/me").set("Cookie", "session=nope");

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

    const res = await request(app).delete("/api/auth/me").set("Cookie", "session=abc");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Could not sign out" });
  });
});
