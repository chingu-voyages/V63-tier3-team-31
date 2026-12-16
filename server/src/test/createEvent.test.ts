import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { eq } from "drizzle-orm";
import { activityLogs } from "../db/schema/activityLogs.js";
import { events } from "../db/schema/events.js";
import { sessions } from "../db/schema/sessions.js";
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

// A few days ahead, so the Event always counts as upcoming whenever the tests run.
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const startAt = new Date(Math.floor(Date.now() / DAY_MS) * DAY_MS + 3 * DAY_MS + 18 * HOUR_MS);

const validEvent = {
  name: "Launch party",
  venue: "Town Hall, 1 Main St",
  startAt: startAt.toISOString(),
  endAt: new Date(startAt.getTime() + 3 * HOUR_MS).toISOString(),
  expectedAttendance: 120,
  ticketPrice: 15.5,
  description: "Celebrating our product launch with the community.",
  registrationLink: "https://example.com/register",
  imageUrl: "https://example.com/launch.png",
};

async function signedInBrowser() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/guest-login");
  return { browser, userId: login.body.user.id as string };
}

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("POST /api/events", () => {
  it("creates the Event for the signed-in Host and returns it", async () => {
    const { browser, userId } = await signedInBrowser();

    const res = await browser.post("/api/events").send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      userId,
      name: "Launch party",
      venue: "Town Hall, 1 Main St",
      eventType: "physical",
      startAt: validEvent.startAt,
      endAt: validEvent.endAt,
      expectedAttendance: 120,
      ticketPrice: "15.50",
      currency: "USD",
      isCancelled: false,
      status: expect.any(String),
      description: validEvent.description,
      registrationLink: "https://example.com/register",
      imageUrl: "https://example.com/launch.png",
    });
    const stored = await testDb.db.select().from(events);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(res.body.event.id);
  });

  it("records the new Event in the Host's recent activity", async () => {
    const { browser, userId } = await signedInBrowser();

    const res = await browser.post("/api/events").send(validEvent);

    const [log] = await testDb.db.select().from(activityLogs);
    expect(log).toMatchObject({
      userId,
      eventId: res.body.event.id,
      actionType: "event_created",
      message: 'Created event "Launch party"',
    });
  });

  it("shows up in the dashboard's upcoming events", async () => {
    const { browser } = await signedInBrowser();
    const created = await browser.post("/api/events").send(validEvent);

    const eventList = await browser.get("/api/events?status=upcoming");

    expect(eventList.body.events.map((event: { id: string }) => event.id)).toEqual([
      created.body.event.id,
    ]);
  });

  it("accepts a missing registration link", async () => {
    const { browser } = await signedInBrowser();
    const { registrationLink: _omit, ...withoutLink } = validEvent;

    const res = await browser.post("/api/events").send({ ...withoutLink, venue: "  Hall  " });

    expect(res.status).toBe(201);
    expect(res.body.event.registrationLink).toBeNull();
    expect(res.body.event.venue).toBe("Hall");
  });

  it("accepts an Event without an image", async () => {
    const { browser } = await signedInBrowser();
    const { imageUrl: _omit, ...withoutImage } = validEvent;

    const res = await browser.post("/api/events").send({ ...withoutImage, imageUrl: "  " });

    expect(res.status).toBe(201);
    expect(res.body.event.imageUrl).toBeNull();
  });

  it("accepts an image link with a query string after the extension", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser
      .post("/api/events")
      .send({ ...validEvent, imageUrl: "https://cdn.example.com/launch.JPG?w=800" });

    expect(res.status).toBe(201);
  });

  it("accepts numbers sent as strings, like form inputs", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser
      .post("/api/events")
      .send({ ...validEvent, expectedAttendance: "40", ticketPrice: "0" });

    expect(res.status).toBe(201);
    expect(res.body.event.expectedAttendance).toBe(40);
    expect(res.body.event.ticketPrice).toBe("0.00");
  });

  it("reports every blank required field", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser
      .post("/api/events")
      .send({ name: "   ", registrationLink: "" });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({
      name: "This is a required field",
      venue: "This is a required field",
      startAt: "This is a required field",
      endAt: "This is a required field",
      expectedAttendance: "This is a required field",
      ticketPrice: "This is a required field",
      description: "This is a required field",
    });
    expect(await testDb.db.select().from(events)).toHaveLength(0);
  });

  it.each([
    ["a name over 50 words", { name: words(51) }, "name", "Must be at most 50 words"],
    [
      "a description over 200 words",
      { description: words(201) },
      "description",
      "Must be at most 200 words",
    ],
    [
      "a registration link without http(s)://",
      { registrationLink: "example.com/register" },
      "registrationLink",
      "Please enter a complete URL starting with http:// or https://",
    ],
    [
      "an image URL without http(s)://",
      { imageUrl: "ftp://example.com/a.png" },
      "imageUrl",
      "Please enter a complete URL starting with http:// or https://",
    ],
    [
      "an image link to a web page",
      { imageUrl: "https://example.com/events/oracle-cloudworld-2023/" },
      "imageUrl",
      "The image link must point to an image file ending in .jpg, .jpeg, .png, .gif, .webp, .avif",
    ],
    [
      "an SVG image link",
      { imageUrl: "https://example.com/logo.svg" },
      "imageUrl",
      "The image link must point to an image file ending in .jpg, .jpeg, .png, .gif, .webp, .avif",
    ],
    [
      "an image extension hidden in the query string",
      { imageUrl: "https://example.com/page.html?file=photo.jpg" },
      "imageUrl",
      "The image link must point to an image file ending in .jpg, .jpeg, .png, .gif, .webp, .avif",
    ],
    [
      "an end time before the start time",
      { endAt: new Date(startAt.getTime() - HOUR_MS).toISOString() },
      "endAt",
      "End time must be after the start time",
    ],
    ["an invalid date", { startAt: "not a date" }, "startAt", "Must be a valid date and time"],
    [
      "a negative attendance",
      { expectedAttendance: -1 },
      "expectedAttendance",
      "Must be a whole number of 0 or more",
    ],
    [
      "a fractional attendance",
      { expectedAttendance: 2.5 },
      "expectedAttendance",
      "Must be a whole number of 0 or more",
    ],
    [
      "a price with 3 decimals",
      { ticketPrice: "1.999" },
      "ticketPrice",
      "Must be a dollar amount of 0 or more, with at most 2 decimals",
    ],
    [
      "a negative price",
      { ticketPrice: -5 },
      "ticketPrice",
      "Must be a dollar amount of 0 or more, with at most 2 decimals",
    ],
  ])("rejects %s", async (_label, change, field, message) => {
    const { browser } = await signedInBrowser();

    const res = await browser.post("/api/events").send({ ...validEvent, ...change });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ [field]: message });
    expect(await testDb.db.select().from(events)).toHaveLength(0);
  });

  it("accepts exactly 50 name words and 200 description words", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser
      .post("/api/events")
      .send({ ...validEvent, name: words(50), description: words(200) });

    expect(res.status).toBe(201);
  });

  it("does not require a venue for virtual events", async () => {
    const { browser } = await signedInBrowser();

    const res = await browser
      .post("/api/events")
      .send({ ...validEvent, eventType: "virtual", venue: "" });

    expect(res.status).toBe(201);
    expect(res.body.event.venue).toBeNull();
  });

  it("ignores a userId in the body: the Event belongs to the signed-in Host", async () => {
    const { browser, userId } = await signedInBrowser();

    const res = await browser
      .post("/api/events")
      .send({ ...validEvent, userId: "00000000-0000-0000-0000-000000000000" });

    expect(res.body.event.userId).toBe(userId);
  });

  describe("auth middleware", () => {
    it("returns 401 without a Session cookie", async () => {
      const res = await request(createApp(testDb.db)).post("/api/events").send(validEvent);

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: "Not signed in" });
      expect(await testDb.db.select().from(events)).toHaveLength(0);
    });

    it("returns 401 with an unknown token", async () => {
      const res = await request(createApp(testDb.db))
        .post("/api/events")
        .set("Cookie", "session=not-a-real-token")
        .send(validEvent);

      expect(res.status).toBe(401);
    });

    it("returns 401 when the Session was revoked", async () => {
      const { browser, userId } = await signedInBrowser();
      await testDb.db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.userId, userId));

      const res = await browser.post("/api/events").send(validEvent);

      expect(res.status).toBe(401);
    });

    it("checks the Session before validating the body", async () => {
      const res = await request(createApp(testDb.db)).post("/api/events").send({});

      expect(res.status).toBe(401);
    });
  });

  it("reports a JSON error when the database is unavailable", async () => {
    const { browser } = await signedInBrowser();
    await testDb.close();

    const res = await browser.post("/api/events").send(validEvent);

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Could not verify your session" });
  });
});
