import { randomUUID } from "node:crypto";
import { expect, test as base } from "@playwright/test";

type EventType = "physical" | "virtual";
type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

export type E2EEvent = {
  id: string;
  userId: string;
  name: string;
  description: string;
  eventType: EventType;
  venue: string | null;
  startAt: string;
  endAt: string;
  expectedAttendance: number;
  ticketPrice: string;
  currency: string;
  registrationLink: string | null;
  imageUrl: string | null;
  isCancelled: boolean;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
};

type CreateEventBody = {
  name: string;
  description: string;
  eventType: EventType;
  venue: string | null;
  startAt: string;
  endAt: string;
  expectedAttendance: number;
  ticketPrice: string | number;
  registrationLink: string | null;
  imageUrl: string;
};

export type CreateEventOverrides = Partial<Omit<CreateEventBody, "startAt" | "endAt">> & {
  startAt?: string | Date;
  endAt?: string | Date;
  /** Cancels the Event right after creating it (it must not have ended yet). */
  cancelled?: boolean;
};

export type E2EAttendee = {
  id: string;
  eventId: string;
  name: string;
  email: string | null;
  promotionalSource: "Email" | "Referral" | "Website" | "Social Media" | null;
  registrationId: string;
  registeredAt: string;
  checkedIn: boolean;
  checkedInAt: string | null;
};

type CreateAttendeeBody = {
  name: string;
  email: string;
  promotionalSource: E2EAttendee["promotionalSource"];
};

type CreateAttendee = (
  eventId: string,
  overrides?: Partial<CreateAttendeeBody>,
) => Promise<E2EAttendee>;

type E2EUser = {
  id: string;
  accountType: "guest" | "registered";
  name: string | null;
  email: string | null;
};

type CleanupAction = () => Promise<void> | void;
type CreateEvent = (overrides?: CreateEventOverrides) => Promise<E2EEvent>;
type TestFixtures = {
  cleanup: (action: CleanupAction) => void;
  authenticatedUser: E2EUser;
  createEvent: CreateEvent;
  createAttendee: CreateAttendee;
};

function isE2EUser(value: unknown): value is E2EUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "accountType" in value &&
    (value.accountType === "guest" || value.accountType === "registered") &&
    "name" in value &&
    (typeof value.name === "string" || value.name === null) &&
    "email" in value &&
    (typeof value.email === "string" || value.email === null)
  );
}

function isE2EEvent(value: unknown): value is E2EEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "userId" in value &&
    typeof value.userId === "string"
  );
}

function isE2EAttendee(value: unknown): value is E2EAttendee {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "eventId" in value &&
    typeof value.eventId === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "email" in value &&
    (typeof value.email === "string" || value.email === null) &&
    "promotionalSource" in value &&
    (value.promotionalSource === null ||
      value.promotionalSource === "Email" ||
      value.promotionalSource === "Referral" ||
      value.promotionalSource === "Website" ||
      value.promotionalSource === "Social Media") &&
    "registrationId" in value &&
    typeof value.registrationId === "string" &&
    "registeredAt" in value &&
    typeof value.registeredAt === "string" &&
    "checkedIn" in value &&
    typeof value.checkedIn === "boolean" &&
    "checkedInAt" in value &&
    (typeof value.checkedInAt === "string" || value.checkedInAt === null)
  );
}

function defaultEventBody(): CreateEventBody {
  const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const endAt = new Date(startAt.getTime() + 2 * 60 * 60 * 1000);

  return {
    name: "E2E Test Event",
    description: "An event created by the E2E test suite.",
    eventType: "physical",
    venue: "E2E Test Venue",
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    expectedAttendance: 50,
    ticketPrice: "10.00",
    registrationLink: "https://example.com/register",
    imageUrl: "https://example.com/event.png",
  };
}

function toIsoString(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : value;
}

export const test = base.extend<TestFixtures>({
  cleanup: async ({}, use) => {
    const actions: CleanupAction[] = [];

    try {
      await use((action) => actions.push(action));
    } finally {
      const errors: unknown[] = [];
      for (const action of actions.reverse()) {
        try {
          await action();
        } catch (error) {
          errors.push(error);
        }
      }

      if (errors.length > 0) {
        throw new AggregateError(errors, "Playwright fixture cleanup failed");
      }
    }
  },
  authenticatedUser: async ({ context, baseURL, cleanup }, use) => {
    if (!baseURL) {
      throw new Error("Playwright baseURL must be configured");
    }

    const apiURL = new URL("/api/auth/guest-login", baseURL).toString();
    const response = await context.request.post(apiURL);
    if (!response.ok()) {
      throw new Error(`Could not create an authenticated test user: ${response.status()}`);
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("user" in payload) ||
      !isE2EUser(payload.user)
    ) {
      throw new Error("Guest-login returned an invalid test user");
    }

    cleanup(async () => {
      const signOut = await context.request.delete(
        new URL("/api/auth/me", baseURL).toString(),
      );
      if (!signOut.ok()) {
        throw new Error(`Could not clean up the test user: ${signOut.status()}`);
      }
    });

    await use(payload.user);
  },
  createEvent: async ({ context, baseURL, authenticatedUser }, use) => {
    if (!baseURL) {
      throw new Error("Playwright baseURL must be configured");
    }

    const apiURL = new URL("/api/events", baseURL).toString();

    await use(async ({ cancelled = false, ...overrides } = {}) => {
      const defaults = defaultEventBody();
      const body: CreateEventBody = {
        ...defaults,
        ...overrides,
        startAt: toIsoString(overrides.startAt ?? defaults.startAt),
        endAt: toIsoString(overrides.endAt ?? defaults.endAt),
      };

      const response = await context.request.post(apiURL, { data: body });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok()) {
        throw new Error(
          `Could not create a test event (${response.status()}): ${JSON.stringify(payload)}`,
        );
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("event" in payload) ||
        !isE2EEvent(payload.event)
      ) {
        throw new Error("Create event returned an invalid event");
      }

      if (payload.event.userId !== authenticatedUser.id) {
        throw new Error("Created event does not belong to the authenticated test user");
      }

      if (cancelled) {
        const cancelResponse = await context.request.patch(
          `${apiURL}/${payload.event.id}/cancel`,
        );
        const cancelPayload: unknown = await cancelResponse.json().catch(() => null);
        if (
          !cancelResponse.ok() ||
          typeof cancelPayload !== "object" ||
          cancelPayload === null ||
          !("event" in cancelPayload) ||
          !isE2EEvent(cancelPayload.event)
        ) {
          throw new Error(
            `Could not cancel the test event (${cancelResponse.status()}): ${JSON.stringify(cancelPayload)}`,
          );
        }
        return cancelPayload.event;
      }

      return payload.event;
    });
  },
  createAttendee: async ({ context, baseURL }, use) => {
    if (!baseURL) {
      throw new Error("Playwright baseURL must be configured");
    }

    await use(async (eventId, overrides = {}) => {
      const body: CreateAttendeeBody = {
        name: `E2E Attendee ${randomUUID()}`,
        email: `attendee-${randomUUID()}@example.com`,
        promotionalSource: null,
        ...overrides,
      };
      const apiURL = new URL(
        `/api/events/${encodeURIComponent(eventId)}/attendees`,
        baseURL,
      ).toString();
      const response = await context.request.post(apiURL, { data: body });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok()) {
        throw new Error(
          `Could not create a test attendee (${response.status()}): ${JSON.stringify(payload)}`,
        );
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("attendee" in payload) ||
        !isE2EAttendee(payload.attendee)
      ) {
        throw new Error("Create attendee returned an invalid attendee");
      }

      if (payload.attendee.eventId !== eventId) {
        throw new Error("Created attendee does not belong to the requested event");
      }

      return payload.attendee;
    });
  },
});

export { expect };
