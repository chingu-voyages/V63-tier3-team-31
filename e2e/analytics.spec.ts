import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { expect, test } from "./fixtures";

async function registerGuest(context: BrowserContext, baseURL: string) {
  const response = await context.request.post(
    new URL("/api/auth/register", baseURL).toString(),
    {
      data: {
        email: `analytics-${randomUUID()}@example.com`,
        password: "correct horse battery",
        name: "Analytics Host",
      },
    },
  );
  if (!response.ok()) {
    throw new Error(`Could not register analytics test user: ${response.status()}`);
  }
}

const savedContent = {
  summary: "The event met 50 percent of expected attendance.",
  insights: ["Referral was the recorded source for 1 attendee."],
  recommendations: ["Promote referral registration for the next event."],
};

test("generates analytics with loading feedback and views the saved report without regenerating", async ({
  authenticatedUser,
  context,
  page,
  baseURL,
  createEvent,
  createAttendee,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL must be configured");
  await registerGuest(context, baseURL);
  const event = await createEvent({
    name: "Analytics Complete Flow",
    expectedAttendance: 20,
  });
  await createAttendee(event.id, {
    name: "Analytics Attendee",
    email: "analytics-attendee@example.com",
    promotionalSource: "Referral",
  });

  const mockReport = {
    id: "report-e2e",
    userId: authenticatedUser.id,
    eventId: event.id,
    generatedAt: "2026-12-10T21:10:00.000Z",
    metrics: {
      event: {
        id: event.id,
        name: event.name,
        startAt: event.startAt,
        endAt: event.endAt,
        currency: "USD",
      },
      registeredAttendees: 1,
      expectedAttendees: 20,
      checkedInAttendees: 0,
      attendanceRate: 0,
      noShowRate: 100,
      noShowRateFinalized: true,
      averageCheckInTime: null,
      ticketRevenue: "10.00",
      demographics: null,
      promotionalSourceBreakdown: [
        { source: "Referral", attendeeCount: 1, percentage: 100 },
      ],
    },
    ...savedContent,
  };

  await page.route(
    `**/api/events/${event.id}/analytics/generate`,
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ report: mockReport }),
      });
    },
  );
  await page.route(
    `**/api/events/${event.id}/analytics/report`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ report: mockReport }),
      }),
  );

  await page.goto(`/events/${event.id}`);
  const generateButton = page.getByRole("button", {
    name: "Generate Event Analytics",
  });
  await generateButton.click();

  await expect(
    page.getByRole("button", { name: "Generating analytics..." }),
  ).toBeDisabled();
  await expect(page.getByText("Event analytics generated successfully")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View Event Analytics" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "View Event Analytics" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/analytics\\?eventId=${event.id}$`),
  );
  await expect(
    page.getByRole("heading", { name: event.name }),
  ).toBeVisible();
  await expect(page.getByText("0%", { exact: true })).toBeVisible();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await expect(page.getByText("0 / 20", { exact: true })).toBeVisible();
  await expect(page.getByText("Referral", { exact: true })).toBeVisible();
  await expect(page.getByText("$10.00", { exact: true })).toBeVisible();
  await expect(page.getByText("Not Provided", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByText(savedContent.recommendations[0]),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { name: event.name }),
  ).toBeVisible();
});

test("shows connection and server analytics errors", async ({
  context,
  baseURL,
  page,
  createEvent,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL must be configured");
  await registerGuest(context, baseURL);
  const event = await createEvent({ name: "Analytics Error Flow" });

  await page.route(
    `**/api/events/${event.id}/analytics/generate`,
    (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: "Could not connect to the AI analytics provider",
        }),
      }),
  );

  await page.goto(`/events/${event.id}`);
  await page
    .getByRole("button", { name: "Generate Event Analytics" })
    .click();

  await expect(
    page.getByText(
      "We couldn't generate the report right now. Please try again later.",
    ),
  ).toBeVisible();
});

test("keeps analytics unavailable to guests in the UI and API", async ({
  authenticatedUser,
  context,
  page,
  baseURL,
  createEvent,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL must be configured");
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Analytics Owner Check" });

  await page.goto(`/analytics?eventId=${event.id}`);
  await expect(page).toHaveURL(/\/dashboard$/);

  const reportResponse = await context.request.get(
    new URL(`/api/events/${event.id}/analytics/report`, baseURL).toString(),
  );
  const generateResponse = await context.request.post(
    new URL(`/api/events/${event.id}/analytics/generate`, baseURL).toString(),
  );

  expect(reportResponse.status()).toBe(403);
  expect(generateResponse.status()).toBe(403);
});

test("displays saved analytics responsively on mobile and desktop", async ({
  authenticatedUser,
  context,
  baseURL,
  page,
  createEvent,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL must be configured");
  await registerGuest(context, baseURL);
  const event = await createEvent({ name: "Responsive Analytics" });
  const report = {
    id: "responsive-report",
    userId: authenticatedUser.id,
    eventId: event.id,
    generatedAt: "2026-12-10T21:10:00.000Z",
    metrics: {
      event: {
        id: event.id,
        name: event.name,
        startAt: event.startAt,
        endAt: event.endAt,
        currency: event.currency,
      },
      registeredAttendees: 1,
      expectedAttendees: event.expectedAttendance,
      checkedInAttendees: 1,
      attendanceRate: 100,
      noShowRate: 0,
      noShowRateFinalized: true,
      averageCheckInTime: null,
      ticketRevenue: "10.00",
      demographics: null,
      promotionalSourceBreakdown: [
        { source: "Referral", attendeeCount: 1, percentage: 100 },
      ],
    },
    ...savedContent,
  };
  await page.route(
    `**/api/events/${event.id}/analytics/report`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ report }),
      }),
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/analytics?eventId=${event.id}`);
  await expect(
    page.getByRole("heading", { name: event.name }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Performance overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Promotional source breakdown" }),
  ).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(
    page.getByRole("heading", { name: "Revenue and demographics" }),
  ).toBeVisible();
});
