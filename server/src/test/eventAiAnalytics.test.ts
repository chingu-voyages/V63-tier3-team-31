import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { users } from "../db/schema/users.js";
import { createApp } from "../app.js";
import {
  generateEventAnalytics,
  type AiProviderFetch,
} from "../services/eventAiAnalytics.service.js";
import { createTestDb } from "./createTestDb.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

let testDb: TestDb;
const originalEnv = {
  AI_PROVIDER: process.env.AI_PROVIDER,
  AI_MODEL: process.env.AI_MODEL,
  AI_API_KEY: process.env.AI_API_KEY,
  AI_REQUEST_TIMEOUT_MS: process.env.AI_REQUEST_TIMEOUT_MS,
};

beforeEach(async () => {
  testDb = await createTestDb();
  process.env.AI_PROVIDER = "openai";
  process.env.AI_MODEL = "test-model";
  process.env.AI_API_KEY = "test-key";
  process.env.AI_REQUEST_TIMEOUT_MS = "1000";
});

afterEach(async () => {
  await testDb.close();
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  jest.restoreAllMocks();
});

async function signIn() {
  const browser = request.agent(createApp(testDb.db));
  const login = await browser.post("/api/auth/guest-login");
  return { browser, userId: login.body.user.id as string };
}

async function addEvent(userId: string) {
  const [event] = await testDb.db
    .insert(events)
    .values({
      userId,
      name: "Private Test Event",
      description: "Event description",
      eventType: "physical",
      startAt: new Date("2026-12-10T17:00:00.000Z"),
      endAt: new Date("2026-12-10T20:00:00.000Z"),
      expectedAttendance: 100,
      ticketPrice: "12.50",
      currency: "USD",
    })
    .returning();
  return event;
}

async function addAttendees(eventId: string) {
  await testDb.db.insert(attendees).values([
    {
      eventId,
      name: "Private Person",
      email: "private@example.com",
      promotionalSource: "Referral",
      registrationId: "REG-PRIVATE",
      checkedIn: true,
      checkedInAt: new Date("2026-12-10T18:10:00.000Z"),
    },
    {
      eventId,
      name: "Other Private Person",
      email: "other-private@example.com",
      promotionalSource: null,
      registrationId: "REG-OTHER",
    },
  ]);
}

function providerFetch(content: unknown, status = 200): AiProviderFetch {
  return async () =>
    ({
      ok: status >= 200 && status < 300,
      status,
      json: async () =>
        status >= 200 && status < 300
          ? {
              choices: [
                {
                  message: { content: JSON.stringify(content) },
                },
              ],
            }
          : {},
      text: async () => JSON.stringify(content),
    }) as Awaited<ReturnType<AiProviderFetch>>;
}

describe("generateEventAnalytics", () => {
  it("generates and saves a valid structured provider response", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);

    let providerBody = "";
    const fetchImpl: AiProviderFetch = async (_input, init) => {
      providerBody = init?.body ?? "";
      return providerFetch({
        summary: "50 percent of registered attendees checked in.",
        insights: ["Referral was recorded for 1 attendee."],
        recommendations: ["Promote referral registration for the next event."],
      })("", { method: "POST" });
    };

    const result = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      fetchImpl,
    );

    expect(result.kind).toBe("generated");
    if (result.kind !== "generated") return;
    expect(result.report.metrics.registeredAttendees).toBe(2);
    expect(result.report.metrics.checkedInAttendees).toBe(1);
    expect(result.report.summary).toBe(
      "50 percent of registered attendees checked in.",
    );

    expect(providerBody).not.toContain("Private Person");
    expect(providerBody).not.toContain("private@example.com");
    expect(providerBody).not.toContain("REG-PRIVATE");
  });

  it("rejects malformed provider JSON", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);

    const result = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "Missing required fields",
      }),
    );

    expect(result.kind).toBe("invalid_provider_response");
  });

  it("rejects unsupported factual numbers and direct identifiers", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);

    const unsupportedNumber = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "999 attendees checked in.",
        insights: ["The event had strong turnout."],
        recommendations: ["Keep the current format."],
      }),
    );
    expect(unsupportedNumber.kind).toBe("invalid_provider_response");

    const directIdentifier = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "Contact private@example.com for details.",
        insights: ["One attendee was recorded."],
        recommendations: ["Use referral promotion."],
      }),
    );
    expect(directIdentifier.kind).toBe("invalid_provider_response");
  });

  it("rejects unsupported promotional sources", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);

    const result = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "Referral promotion was used.",
        insights: ["LinkedIn brought in most attendees."],
        recommendations: ["Keep promoting on LinkedIn."],
      }),
    );

    expect(result.kind).toBe("invalid_provider_response");
  });

  it("reports provider outages and missing configuration", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);

    const outage = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({}, 503),
    );
    expect(outage).toEqual({ kind: "provider_error", status: 503 });

    delete process.env.AI_API_KEY;
    const missingConfig = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "Valid",
        insights: ["Valid"],
        recommendations: ["Valid"],
      }),
    );
    expect(missingConfig).toEqual({ kind: "provider_not_configured" });
  });

  it("returns a bad-gateway result for a network failure", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);

    const networkFailure: AiProviderFetch = async () => {
      throw new Error("Network unavailable");
    };

    await expect(
      generateEventAnalytics(testDb.db, userId, event.id, networkFailure),
    ).resolves.toEqual({ kind: "provider_error", status: 502 });
  });

  it("returns a gateway-timeout result when the provider exceeds the configured timeout", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);
    process.env.AI_REQUEST_TIMEOUT_MS = "5";

    const slowProvider: AiProviderFetch = async (_input, init) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("Timed out");
          error.name = "AbortError";
          reject(error);
        });
      }) as Promise<Awaited<ReturnType<AiProviderFetch>>>;

    await expect(
      generateEventAnalytics(testDb.db, userId, event.id, slowProvider),
    ).resolves.toEqual({ kind: "provider_error", status: 504 });
  });

  it("does not reveal analytics for another host", async () => {
    const { browser } = await signIn();
    const [otherUser] = await testDb.db.insert(users).values({}).returning();
    const event = await addEvent(otherUser.id);

    const response = await browser.post(
      `/api/events/${event.id}/analytics/generate`,
    );
    expect(response.status).toBe(404);
  });

  it("requires authentication for generation", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);

    const response = await request(createApp(testDb.db)).post(
      `/api/events/${event.id}/analytics/generate`,
    );
    expect(response.status).toBe(401);
  });

  it("returns clear API status codes for provider outage and missing configuration", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async () =>
        ({
          ok: false,
          status: 503,
          json: async () => ({}),
          text: async () => "",
        })) as typeof fetch;

      const outage = await browser.post(
        `/api/events/${event.id}/analytics/generate`,
      );
      expect(outage.status).toBe(503);
      expect(outage.body).toEqual({
        error: "Could not connect to the AI analytics provider",
      });

      delete process.env.AI_API_KEY;
      const missing = await browser.post(
        `/api/events/${event.id}/analytics/generate`,
      );
      expect(missing.status).toBe(503);
      expect(missing.body).toEqual({
        error: "AI analytics is not configured",
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
