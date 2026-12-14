import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** The status badge on the event detail page, e.g. "● Upcoming". */
function statusBadge(page: Page, label: string) {
  return page.getByText(new RegExp(`^●\s*${label}$`));
}

const HOUR = 60 * 60 * 1000;

test("cancels an upcoming event from its detail page after confirmation", async ({
  page,
  createEvent,
}) => {
  const event = await createEvent({ name: "Event To Cancel" });

  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole("heading", { name: "Event To Cancel" })).toBeVisible();
  await expect(statusBadge(page, "Upcoming")).toBeVisible();

  // "Keep event" leaves it alone.
  await page.getByRole("button", { name: "Cancel event" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Cancel this event?" });
  await expect(dialog).toContainText('"Event To Cancel"');
  await dialog.getByRole("button", { name: "Keep event" }).click();
  await expect(dialog).toBeHidden();
  await expect(statusBadge(page, "Upcoming")).toBeVisible();

  // Confirming cancels it: the badge changes and the button goes away.
  await page.getByRole("button", { name: "Cancel event" }).click();
  await dialog.getByRole("button", { name: "Cancel event" }).click();

  await expect(page.getByText("Event cancelled")).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(statusBadge(page, "Cancelled")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel event" })).toHaveCount(0);

  // It stays cancelled after a reload, and the API reports it.
  await page.reload();
  await expect(statusBadge(page, "Cancelled")).toBeVisible();
  const response = await page.request.get(`/api/events/${event.id}`);
  expect(await response.json()).toMatchObject({ isCancelled: true, status: "cancelled" });

  // It leaves the Upcoming count on the dashboard and shows in recent activity.
  await page.goto("/dashboard");
  const upcoming = page.locator("article").filter({ hasText: "Upcoming" });
  await expect(upcoming.locator("p").first()).toHaveText("0");
  await expect(page.getByText('Cancelled event "Event To Cancel"')).toBeVisible();
});

test("can cancel an ongoing event but not a completed one", async ({
  page,
  createEvent,
}) => {
  const ongoing = await createEvent({
    name: "Ongoing Event",
    startAt: new Date(Date.now() - HOUR),
    endAt: new Date(Date.now() + HOUR),
  });
  const completed = await createEvent({
    name: "Completed Event",
    startAt: new Date(Date.now() - 3 * HOUR),
    endAt: new Date(Date.now() - 2 * HOUR),
  });

  await page.goto(`/events/${ongoing.id}`);
  await expect(statusBadge(page, "Ongoing")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel event" })).toBeVisible();

  await page.goto(`/events/${completed.id}`);
  await expect(statusBadge(page, "Completed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel event" })).toHaveCount(0);

  const response = await page.request.patch(`/api/events/${completed.id}/cancel`);
  expect(response.status()).toBe(409);
});

test("ignores a status sent when creating an event", async ({ createEvent }) => {
  // The status is always derived from the dates; a client can't set it.
  const event = await createEvent({
    name: "Sneaky Status",
    ...({ status: "cancelled" } as object),
  });

  expect(event.isCancelled).toBe(false);
  expect(event.status).toBe("upcoming");
});

test("cannot cancel another host's event through the API", async ({
  createEvent,
  playwright,
  baseURL,
}) => {
  const event = await createEvent({ name: "Someone Else's Event" });

  const stranger = await playwright.request.newContext({ baseURL });
  await stranger.post("/api/auth/guest-login");
  const response = await stranger.patch(`/api/events/${event.id}/cancel`);
  await stranger.delete("/api/auth/me");
  await stranger.dispose();

  expect(response.status()).toBe(404);
});
