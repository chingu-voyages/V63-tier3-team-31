import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { createApp } from "../app.js";
import { createTestDb } from "./createTestDb.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

let testDb: TestDb;
let app: ReturnType<typeof createApp>;

const PASSWORD = "correct horse battery";

beforeEach(async () => {
  testDb = await createTestDb();
  app = createApp(testDb.db);
});

afterEach(async () => {
  await testDb.close();
});

/** A browser signed in as a brand-new Registered Host. */
async function registeredAgent(email = "anna@example.com", name = "Anna") {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({ email, password: PASSWORD, name });
  expect(res.status).toBe(201);
  return agent;
}

/** A browser signed in as a new Guest. */
async function guestAgent() {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/guest-login");
  expect(res.status).toBe(201);
  return agent;
}

describe("PATCH /api/account/profile", () => {
  it("renames the signed-in Host", async () => {
    const agent = await registeredAgent();

    const res = await agent.patch("/api/account/profile").send({ name: "  Anna Lee  " });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: "Anna Lee", email: "anna@example.com" });
    const me = await agent.get("/api/auth/me");
    expect(me.body.user.name).toBe("Anna Lee");
  });

  it("lets a Guest name themselves", async () => {
    const agent = await guestAgent();

    const res = await agent.patch("/api/account/profile").send({ name: "Sam" });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: "Sam", accountType: "guest" });
  });

  it("rejects a blank name with a field error", async () => {
    const agent = await registeredAgent();

    const res = await agent.patch("/api/account/profile").send({ name: "   " });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ name: "Name is required" });
    const me = await agent.get("/api/auth/me");
    expect(me.body.user.name).toBe("Anna");
  });

  it("needs a signed-in Host", async () => {
    const res = await request(app).patch("/api/account/profile").send({ name: "Anna" });

    expect(res.status).toBe(401);
  });
});

/** A 1×1 transparent PNG. */
const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

describe("PUT /api/account/avatar", () => {
  it("sets the Host's profile picture", async () => {
    const agent = await registeredAgent();

    const res = await agent.put("/api/account/avatar").send({ image: TINY_PNG });

    expect(res.status).toBe(200);
    expect(res.body.user.avatarUrl).toBe(TINY_PNG);
    const me = await agent.get("/api/auth/me");
    expect(me.body.user.avatarUrl).toBe(TINY_PNG);
  });

  it.each([
    ["a non-image data URL", "data:text/html;base64,PGgxPmhpPC9oMT4="],
    ["a remote URL", "https://example.com/me.png"],
    ["an oversized image", `data:image/png;base64,${"A".repeat(400_000)}`],
  ])("rejects %s", async (_label, image) => {
    const agent = await registeredAgent();

    const res = await agent.put("/api/account/avatar").send({ image });

    expect(res.status).toBe(400);
    expect(res.body.fields.image).toEqual(expect.any(String));
    const me = await agent.get("/api/auth/me");
    expect(me.body.user.avatarUrl).toBeNull();
  });
});

describe("DELETE /api/account/avatar", () => {
  it("removes the Host's profile picture", async () => {
    const agent = await registeredAgent();
    await agent.put("/api/account/avatar").send({ image: TINY_PNG });

    const res = await agent.delete("/api/account/avatar");

    expect(res.status).toBe(200);
    expect(res.body.user.avatarUrl).toBeNull();
  });
});

describe("PATCH /api/account/email", () => {
  it("changes the email the Host logs in with", async () => {
    const agent = await registeredAgent();

    const res = await agent
      .patch("/api/account/email")
      .send({ email: " Anna.Lee@Example.com ", currentPassword: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("anna.lee@example.com");
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "anna.lee@example.com", password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it("needs the current password", async () => {
    const agent = await registeredAgent();

    const res = await agent
      .patch("/api/account/email")
      .send({ email: "new@example.com", currentPassword: "wrong password" });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ currentPassword: "Incorrect password" });
    expect((await agent.get("/api/auth/me")).body.user.email).toBe("anna@example.com");
  });

  it("refuses an email another Host already uses", async () => {
    await registeredAgent("taken@example.com", "Taken");
    const agent = await registeredAgent();

    const res = await agent
      .patch("/api/account/email")
      .send({ email: "taken@example.com", currentPassword: PASSWORD });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ email: "An account with this email already exists" });
  });

  it("is not available to a Guest", async () => {
    const agent = await guestAgent();

    const res = await agent
      .patch("/api/account/email")
      .send({ email: "guest@example.com", currentPassword: "anything at all" });

    expect(res.status).toBe(403);
  });
});

describe("PATCH /api/account/password", () => {
  const NEW_PASSWORD = "a brand new passphrase";

  it("changes the password and signs out every other browser", async () => {
    const agent = await registeredAgent();
    const otherBrowser = request.agent(app);
    await otherBrowser.post("/api/auth/login").send({ email: "anna@example.com", password: PASSWORD });

    const res = await agent
      .patch("/api/account/password")
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(res.status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(200);
    expect((await otherBrowser.get("/api/auth/me")).status).toBe(401);
    const oldLogin = await request(app).post("/api/auth/login").send({ email: "anna@example.com", password: PASSWORD });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "anna@example.com", password: NEW_PASSWORD });
    expect(newLogin.status).toBe(200);
  });

  it.each([
    [{ currentPassword: "wrong password", newPassword: NEW_PASSWORD }, { currentPassword: "Incorrect password" }],
    [{ currentPassword: PASSWORD, newPassword: "short" }, { newPassword: "Password must be at least 8 characters" }],
    [{ currentPassword: PASSWORD, newPassword: PASSWORD }, { newPassword: "Choose a password you haven't used here" }],
  ])("refuses %j", async (body, fields) => {
    const agent = await registeredAgent();

    const res = await agent.patch("/api/account/password").send(body);

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(fields);
    const login = await request(app).post("/api/auth/login").send({ email: "anna@example.com", password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it("is not available to a Guest", async () => {
    const agent = await guestAgent();

    const res = await agent
      .patch("/api/account/password")
      .send({ currentPassword: "anything at all", newPassword: NEW_PASSWORD });

    expect(res.status).toBe(403);
  });
});

const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

/** Signs Anna in from another browser with the given user agent. */
async function loginFrom(userAgent: string) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/login")
    .set("User-Agent", userAgent)
    .send({ email: "anna@example.com", password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}

describe("GET /api/account/sessions", () => {
  it("lists where the Host is signed in, this browser first", async () => {
    await registeredAgent();
    const phone = await loginFrom(IPHONE);
    const laptop = await loginFrom(FIREFOX);

    const res = await laptop.get("/api/account/sessions");

    expect(res.status).toBe(200);
    expect(res.body.sessions).toHaveLength(3);
    expect(res.body.sessions[0]).toMatchObject({ current: true, browser: "Firefox", os: "Windows" });
    expect(res.body.sessions.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    expect(res.body.sessions).toContainEqual(
      expect.objectContaining({ current: false, browser: "Safari", os: "iOS", lastActiveAt: expect.any(String) }),
    );
    await phone.delete("/api/auth/me");
    expect((await laptop.get("/api/account/sessions")).body.sessions).toHaveLength(2);
  });
});

describe("DELETE /api/account/sessions/:id", () => {
  async function sessionIds(agent: ReturnType<typeof request.agent>) {
    const res = await agent.get("/api/account/sessions");
    return res.body.sessions as { id: string; current: boolean }[];
  }

  it("signs one other browser out", async () => {
    const laptop = await registeredAgent();
    const phone = await loginFrom(IPHONE);
    const phoneSession = (await sessionIds(phone)).find((s) => s.current)!;

    const res = await laptop.delete(`/api/account/sessions/${phoneSession.id}`);

    expect(res.status).toBe(204);
    expect((await phone.get("/api/auth/me")).status).toBe(401);
    expect((await laptop.get("/api/auth/me")).status).toBe(200);
  });

  it("cannot touch another Host's Session", async () => {
    const intruder = await registeredAgent("eve@example.com", "Eve");
    const anna = await loginFromNewAccount();
    const annaSession = (await sessionIds(anna)).find((s) => s.current)!;

    const res = await intruder.delete(`/api/account/sessions/${annaSession.id}`);

    expect(res.status).toBe(404);
    expect((await anna.get("/api/auth/me")).status).toBe(200);
  });

  it("does not end this browser's own Session", async () => {
    const laptop = await registeredAgent();
    const current = (await sessionIds(laptop)).find((s) => s.current)!;

    const res = await laptop.delete(`/api/account/sessions/${current.id}`);

    expect(res.status).toBe(400);
    expect((await laptop.get("/api/auth/me")).status).toBe(200);
  });

  /** Anna's account, created and signed in from a fresh browser. */
  async function loginFromNewAccount() {
    return registeredAgent("anna@example.com", "Anna");
  }
});

describe("DELETE /api/account/sessions", () => {
  it("signs out every browser except this one", async () => {
    const laptop = await registeredAgent();
    const phone = await loginFrom(IPHONE);
    const tablet = await loginFrom(FIREFOX);

    const res = await laptop.delete("/api/account/sessions");

    expect(res.status).toBe(204);
    expect((await phone.get("/api/auth/me")).status).toBe(401);
    expect((await tablet.get("/api/auth/me")).status).toBe(401);
    expect((await laptop.get("/api/account/sessions")).body.sessions).toHaveLength(1);
  });
});

describe("DELETE /api/account", () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const event = {
    name: "Launch party",
    venue: "Town Hall, 1 Main St",
    startAt: new Date(Date.now() + DAY_MS).toISOString(),
    endAt: new Date(Date.now() + DAY_MS + 3 * 60 * 60 * 1000).toISOString(),
    expectedAttendance: 120,
    ticketPrice: 0,
    description: "Celebrating our product launch.",
    imageUrl: "https://example.com/launch.png",
  };

  it("deletes the Host, their data and every Session", async () => {
    const agent = await registeredAgent();
    expect((await agent.post("/api/events").send(event)).status).toBe(201);
    const phone = await loginFrom(IPHONE);

    const res = await agent.delete("/api/account").send({ password: PASSWORD });

    expect(res.status).toBe(204);
    expect(res.headers["set-cookie"]?.[0]).toMatch(/^session=;/);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
    expect((await phone.get("/api/auth/me")).status).toBe(401);
    const login = await request(app).post("/api/auth/login").send({ email: "anna@example.com", password: PASSWORD });
    expect(login.status).toBe(401);

    // The email is free again, and the new account starts empty.
    const fresh = await registeredAgent();
    expect((await fresh.get("/api/events/summary")).body.totalEvents).toBe(0);
  });

  it("needs the password", async () => {
    const agent = await registeredAgent();

    const res = await agent.delete("/api/account").send({ password: "wrong password" });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ password: "Incorrect password" });
    expect((await agent.get("/api/auth/me")).status).toBe(200);
  });

  it("is not available to a Guest", async () => {
    const agent = await guestAgent();

    const res = await agent.delete("/api/account").send({ password: "anything at all" });

    expect(res.status).toBe(403);
    expect((await agent.get("/api/auth/me")).status).toBe(200);
  });
});
