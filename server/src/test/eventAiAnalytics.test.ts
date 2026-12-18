import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { randomUUID } from "node:crypto";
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
  const login = await browser.post("/api/auth/register").send({
    email: `${randomUUID()}@example.com`,
    password: "correct horse battery",
  });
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

function geminiFetch(content: unknown, status = 200): AiProviderFetch {
  return async () =>
    ({
      ok: status >= 200 && status < 300,
      status,
      json: async () =>
        status >= 200 && status < 300
          ? {
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text:
                          typeof content === "string"
                            ? content
                            : JSON.stringify(content),
                      },
                    ],
                  },
                },
              ],
            }
          : {},
      text: async () => "",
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
    expect(providerBody).not.toContain("noShowRateFinalized");
    expect(providerBody).not.toContain("averageCheckInTime");
    expect(providerBody).not.toContain("startAt");
    expect(providerBody).not.toContain("endAt");
    expect(providerBody).not.toContain("2026-12-10T");
    const suppliedPayload = JSON.parse(
      JSON.parse(providerBody).messages[1].content,
    );
    expect(suppliedPayload.promotionalSourceBreakdown).toEqual([
      {
        source: "Referral",
        registrations: 1,
        registrationPercentage: 50,
      },
      {
        source: "Not Provided",
        registrations: 1,
        registrationPercentage: 50,
      },
    ]);
    expect(suppliedPayload.event).toEqual({
      name: "Private Test Event",
      currency: "USD",
      ticketPrice: "12.50",
    });
    expect(suppliedPayload.metrics).toEqual({
      registeredAttendees: 2,
      expectedAttendees: 100,
      checkedInAttendees: 1,
      attendanceRate: 50,
      noShowRate: 50,
      ticketRevenue: "25.00",
    });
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

  it("sends OpenAI-format requests to OpenRouter", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);
    process.env.AI_PROVIDER = "openrouter";
    process.env.AI_MODEL = "deepseek/deepseek-chat";

    let requestUrl = "";
    let requestHeaders: Record<string, string> = {};
    let requestBody = "";
    const fetchImpl: AiProviderFetch = async (input, init) => {
      requestUrl = input;
      requestHeaders = init?.headers ?? {};
      requestBody = init?.body ?? "";
      return providerFetch({
        summary: "One of two registered attendees checked in.",
        insights: ["Referral was recorded for 1 attendee."],
        recommendations: ["Review the referral registration channel."],
      })("", { method: "POST" });
    };

    const result = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      fetchImpl,
    );

    expect(result.kind).toBe("generated");
    expect(requestUrl).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(requestHeaders).toEqual({
      Authorization: "Bearer test-key",
      "Content-Type": "application/json",
    });
    const body = JSON.parse(requestBody);
    expect(body.model).toBe("deepseek/deepseek-chat");
    expect(body.provider).toEqual({ require_parameters: true });
    expect(body.response_format.type).toBe("json_schema");
  });

  it("uses Gemini structured output and validates its response", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    await addAttendees(event.id);
    process.env.AI_PROVIDER = "gemini";
    process.env.AI_MODEL = "gemini-test-model";

    let requestUrl = "";
    let requestHeaders: Record<string, string> = {};
    let requestBody = "";
    const fetchImpl: AiProviderFetch = async (input, init) => {
      requestUrl = input;
      requestHeaders = init?.headers ?? {};
      requestBody = init?.body ?? "";
      return geminiFetch({
        summary: "One of two registered attendees checked in.",
        insights: ["Referral was recorded for 1 attendee."],
        recommendations: ["Review the referral registration channel."],
      })("", { method: "POST" });
    };

    const result = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      fetchImpl,
    );

    expect(result.kind).toBe("generated");
    expect(requestUrl).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent",
    );
    expect(requestHeaders).toEqual({
      "x-goog-api-key": "test-key",
      "Content-Type": "application/json",
    });
    expect(requestBody).toContain('"responseMimeType":"application/json"');
    expect(requestBody).not.toContain("Private Person");
    expect(requestBody).not.toContain("private@example.com");
    expect(requestBody).not.toContain("REG-PRIVATE");
  });

  it("rejects malformed Gemini structured output", async () => {
    const { userId } = await signIn();
    const event = await addEvent(userId);
    process.env.AI_PROVIDER = "gemini";

    const result = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      geminiFetch("not valid JSON"),
    );

    expect(result.kind).toBe("invalid_provider_response");
  });

  it("rejects unsupported numbers, internal flags, and direct identifiers", async () => {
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

    const internalFlag = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "The no-show rate was finalized as false.",
        insights: ["Referral was recorded for 1 attendee."],
        recommendations: ["Review the referral registrations."],
      }),
    );
    expect(internalFlag.kind).toBe("invalid_provider_response");

    const rawTimestamp = await generateEventAnalytics(
      testDb.db,
      userId,
      event.id,
      providerFetch({
        summary: "The event started at 2026-12-10T18:00:00.000Z.",
        insights: ["Referral was recorded for 1 attendee."],
        recommendations: ["Review the referral registrations."],
      }),
    );
    expect(rawTimestamp.kind).toBe("invalid_provider_response");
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
    const report = await request(createApp(testDb.db)).get(
      `/api/events/${event.id}/analytics/report`,
    );
    expect(response.status).toBe(401);
    expect(report.status).toBe(401);
  });

  it("denies analytics access to guest accounts", async () => {
    const browser = request.agent(createApp(testDb.db));
    const guest = await browser.post("/api/auth/guest-login");
    const event = await addEvent(guest.body.user.id as string);

    const generate = await browser.post(
      `/api/events/${event.id}/analytics/generate`,
    );
    const report = await browser.get(
      `/api/events/${event.id}/analytics/report`,
    );

    expect(generate.status).toBe(403);
    expect(generate.body).toEqual({ error: "Registered account required" });
    expect(report.status).toBe(403);
    expect(report.body).toEqual({ error: "Registered account required" });
  });

  it("returns clear API status codes for provider outage and missing configuration", async () => {
    const { browser, userId } = await signIn();
    const event = await addEvent(userId);

    const originalFetch = globalThis.fetch;
    const providerErrorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      globalThis.fetch = async () => new Response(null, { status: 503 });

      const outage = await browser.post(
        `/api/events/${event.id}/analytics/generate`,
      );
      expect(outage.status).toBe(503);
      expect(outage.body).toEqual({
        error: "AI analytics provider is experiencing high demand",
      });
      expect(providerErrorLog).toHaveBeenCalledWith(
        "event analytics provider request failed",
        { provider: "openai", status: 503, detail: null },
      );

      globalThis.fetch = async () =>
        new Response(
          JSON.stringify({
            error: {
              status: "NOT_FOUND",
              message: "Model test-model not found; test-key was rejected",
            },
          }),
          { status: 404, headers: { "Content-Type": "application/json" } },
        );
      const missingModel = await browser.post(
        `/api/events/${event.id}/analytics/generate`,
      );
      expect(missingModel.status).toBe(502);
      expect(providerErrorLog).toHaveBeenLastCalledWith(
        "event analytics provider request failed",
        {
          provider: "openai",
          status: 404,
          detail: "NOT_FOUND: Model test-model not found; [redacted] was rejected",
        },
      );

      delete process.env.AI_API_KEY;
      const missing = await browser.post(
        `/api/events/${event.id}/analytics/generate`,
      );
      expect(missing.status).toBe(503);
      expect(missing.body).toEqual({
        error: "AI analytics is not configured",
      });

      process.env.AI_API_KEY = "test-key";
      globalThis.fetch = async () => new Response(null, { status: 429 });
      const rateLimited = await browser.post(
        `/api/events/${event.id}/analytics/generate`,
      );
      expect(rateLimited.status).toBe(429);
      expect(rateLimited.body).toEqual({
        error: "AI analytics provider rate limit reached. Please try again later.",
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
