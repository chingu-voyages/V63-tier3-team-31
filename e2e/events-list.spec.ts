import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function relativeDate(offsetMs: number): Date {
  return new Date(Date.now() + offsetMs);
}

function formatDateRange(startAt: string, endAt: string): string {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });
  const timeFormatter = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const startTime = timeFormatter.format(start);
  const endTime = timeFormatter.format(end);

  if (start.toDateString() === end.toDateString()) {
    return `${dateFormatter.format(start)}, ${startTime} to ${endTime}`;
  }

  return `${dateFormatter.format(start)}, ${startTime} to ${dateFormatter.format(end)}, ${endTime}`;
}

function eventList(page: Page) {
  return page.locator('section[aria-labelledby="events-list-heading"]');
}

async function openEvents(page: Page) {
  await page.goto("/events");
  await expect(
    page.getByRole("heading", { name: "Events", exact: true }),
  ).toBeVisible();
}

async function expectSummaryValue(page: Page, label: string, value: number) {
  const card = page.locator("article").filter({ hasText: label });
  await expect(card.locator("p").first()).toHaveText(String(value));
}

test("shows summary counts, orders event cards, and renders their details", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  const ongoing = await createEvent({
    name: "Ongoing E2E",
    venue: "Ongoing Hall",
    status: "ongoing",
    startAt: relativeDate(-HOUR),
    endAt: relativeDate(HOUR),
  });
  const upcomingLater = await createEvent({
    name: "Upcoming Later",
    venue: "Later Hall",
    startAt: relativeDate(5 * DAY),
    endAt: relativeDate(5 * DAY + 2 * HOUR),
  });
  const upcomingSooner = await createEvent({
    name: "Upcoming Sooner",
    venue: "Sooner Hall",
    startAt: relativeDate(2 * DAY),
    endAt: relativeDate(2 * DAY + 2 * HOUR),
  });
  const completed = await createEvent({
    name: "Completed E2E",
    venue: "Completed Hall",
    status: "completed",
    startAt: relativeDate(-2 * DAY),
    endAt: relativeDate(-2 * DAY + 2 * HOUR),
  });
  const cancelled = await createEvent({
    name: "Cancelled E2E",
    venue: "Cancelled Hall",
    status: "cancelled",
    startAt: relativeDate(3 * DAY),
    endAt: relativeDate(3 * DAY + 2 * HOUR),
  });

  await openEvents(page);

  await expectSummaryValue(page, "Total Events", 5);
  await expectSummaryValue(page, "Ongoing", 1);
  await expectSummaryValue(page, "Upcoming", 2);
  await expectSummaryValue(page, "Completed", 1);

  const list = eventList(page);
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Ongoing E2E",
    "Upcoming Sooner",
    "Upcoming Later",
    "Completed E2E",
    "Cancelled E2E",
  ]);

  const expectedCards = [
    { event: ongoing, status: "Ongoing" },
    { event: upcomingSooner, status: "Upcoming" },
    { event: upcomingLater, status: "Upcoming" },
    { event: completed, status: "Completed" },
    { event: cancelled, status: "Cancelled" },
  ];

  for (const { event, status } of expectedCards) {
    const card = list.getByRole("link", { name: new RegExp(event.name) });
    await expect(card.getByText(status, { exact: true })).toBeVisible();
    await expect(card.getByText(event.venue ?? "Venue TBD")).toBeVisible();
    await expect(
      card.getByText(formatDateRange(event.startAt, event.endAt)),
    ).toBeVisible();
  }
});

test("searches by event name and venue, then clears no-results filters", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  await createEvent({
    name: "Summer Gala",
    venue: "Grand Hall",
    startAt: relativeDate(3 * DAY),
    endAt: relativeDate(3 * DAY + 2 * HOUR),
  });
  await createEvent({
    name: "Winter Gala",
    venue: "Ice Arena",
    startAt: relativeDate(4 * DAY),
    endAt: relativeDate(4 * DAY + 2 * HOUR),
  });
  await createEvent({
    name: "Tech Meetup",
    venue: "Innovation Center",
    startAt: relativeDate(5 * DAY),
    endAt: relativeDate(5 * DAY + 2 * HOUR),
  });

  await openEvents(page);

  const list = eventList(page);
  const search = page.getByRole("searchbox", { name: "Search events" });

  await expect(list.getByRole("heading", { level: 3 })).toHaveCount(3);

  await search.fill("gala");
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Summer Gala",
    "Winter Gala",
  ]);
  await expect(
    list.getByRole("heading", { name: "Tech Meetup" }),
  ).toHaveCount(0);

  await search.fill("Ice Arena");
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Winter Gala",
  ]);

  await search.fill("missing event");
  await expect(
    page.getByRole("heading", { name: "No events match your filters" }),
  ).toBeVisible();
  await expect(page.getByText("No events yet")).toHaveCount(0);

  await page.getByRole("button", { name: "Clear filters" }).click();

  await expect(search).toHaveValue("");
  await expect(page.getByRole("button", { name: "All" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(list.getByRole("heading", { level: 3 })).toHaveCount(3);
});

test("uses the Ongoing and Upcoming status filters", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  await createEvent({
    name: "Filter Ongoing",
    venue: "Ongoing Venue",
    status: "ongoing",
    startAt: relativeDate(-HOUR),
    endAt: relativeDate(HOUR),
  });
  await createEvent({
    name: "Filter Upcoming",
    venue: "Upcoming Venue",
    startAt: relativeDate(2 * DAY),
    endAt: relativeDate(2 * DAY + 2 * HOUR),
  });

  await openEvents(page);

  const list = eventList(page);
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Filter Ongoing",
    "Filter Upcoming",
  ]);

  await page.getByRole("button", { name: "Ongoing" }).click();
  await expect(page.getByRole("button", { name: "Ongoing" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Filter Ongoing",
  ]);

  await page.getByRole("button", { name: "Upcoming" }).click();
  await expect(page.getByRole("button", { name: "Upcoming" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Filter Upcoming",
  ]);

  await page.getByRole("button", { name: "All" }).click();
  await expect(list.getByRole("heading", { level: 3 })).toHaveText([
    "Filter Ongoing",
    "Filter Upcoming",
  ]);
});

test("paginates more than 10 events", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  const names: string[] = [];
  for (let index = 1; index <= 12; index += 1) {
    const name = `Paged Event ${String(index).padStart(2, "0")}`;
    const startOffset = (index + 2) * DAY;
    await createEvent({
      name,
      venue: `Paged Venue ${index}`,
      startAt: relativeDate(startOffset),
      endAt: relativeDate(startOffset + 2 * HOUR),
    });
    names.push(name);
  }

  await openEvents(page);

  const list = eventList(page);

  await expect(page.getByText("Showing 1–10 of 12")).toBeVisible();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect(list.getByRole("heading", { level: 3 })).toHaveText(
    names.slice(0, 10),
  );

  await page.getByRole("button", { name: "Next page" }).click();

  await expect(page.getByText("Showing 11–12 of 12")).toBeVisible();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(list.getByRole("heading", { level: 3 })).toHaveText(
    names.slice(10),
  );
  await expect(
    page.getByRole("button", { name: "Previous page" }),
  ).toBeEnabled();
  await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
});
