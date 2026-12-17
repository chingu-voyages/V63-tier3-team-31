import { expect, test } from "./fixtures";

const savedContent = {
  summary: "The event met 50 percent of expected attendance.",
  insights: ["Referral was the recorded source for 1 attendee."],
  recommendations: ["Promote referral registration for the next event."],
};

test("generates analytics with loading feedback and views the saved report without regenerating", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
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
      actualRevenue: null,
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
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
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
    page.getByText("Something went wrong. Please try again"),
  ).toBeVisible();
});

test("shows no saved report and prevents cross-host report access", async ({
  authenticatedUser,
  page,
  createEvent,
  baseURL,
  playwright,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Analytics Owner Check" });

  await page.goto(`/analytics?eventId=${event.id}`);
  await expect(
    page.getByText("Saved analytics are unavailable or have not been generated."),
  ).toBeVisible();

  const stranger = await playwright.request.newContext({ baseURL });
  await stranger.post("/api/auth/guest-login");
  const reportResponse = await stranger.get(
    `/api/events/${event.id}/analytics/report`,
  );
  const generateResponse = await stranger.post(
    `/api/events/${event.id}/analytics/generate`,
  );
  await stranger.delete("/api/auth/me");
  await stranger.dispose();

  expect(reportResponse.status()).toBe(404);
  expect(generateResponse.status()).toBe(404);
});

test("displays saved analytics responsively on mobile and desktop", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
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
      actualRevenue: null,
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
