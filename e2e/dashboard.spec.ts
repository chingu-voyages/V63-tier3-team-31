import { expect, test } from "./fixtures";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function expectSummaryValue(
  page: import("@playwright/test").Page,
  label: string,
  value: number,
) {
  const summary = page
    .locator("section")
    .filter({ has: page.getByText("Total Events", { exact: true }) });
  const card = summary.locator("article").filter({ hasText: label });
  return expect(card.locator("p").first()).toHaveText(String(value));
}

test("shows the empty dashboard state for a new guest", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Welcome, Guest" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No events yet" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No events yet" })
      .locator("..")
      .getByRole("button", { name: "Create an Event" }),
  ).toBeVisible();
});

test("shows event summaries, current/upcoming events, and attendee activity", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  const now = Date.now();
  const ongoing = await createEvent({
    name: "Dashboard Ongoing Event",
    status: "ongoing",
    startAt: new Date(now - HOUR),
    endAt: new Date(now + HOUR),
  });
  await createEvent({
    name: "Dashboard Upcoming Event",
    status: "upcoming",
    startAt: new Date(now + DAY),
    endAt: new Date(now + DAY + HOUR),
  });
  await createEvent({
    name: "Dashboard Completed Event",
    status: "completed",
    startAt: new Date(now - 2 * DAY),
    endAt: new Date(now - 2 * DAY + HOUR),
  });
  await createAttendee(ongoing.id, {
    name: "Dashboard Attendee",
    email: "dashboard-attendee@example.com",
  });

  await page.goto("/dashboard");

  await expectSummaryValue(page, "Total Events", 3);
  await expectSummaryValue(page, "Ongoing", 1);
  await expectSummaryValue(page, "Upcoming", 1);
  await expectSummaryValue(page, "Completed", 1);
  await expect(
    page.getByRole("link", { name: "View event: Dashboard Ongoing Event" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View event: Dashboard Upcoming Event" }),
  ).toBeVisible();
  await expect(
    page.getByText("Dashboard Attendee was added to Dashboard Ongoing Event."),
  ).toBeVisible();
});
