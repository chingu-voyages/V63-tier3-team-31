import { expect, test } from "./fixtures";

test("deletes an event from its detail page after confirmation", async ({
  page,
  createEvent,
}) => {
  const kept = await createEvent({ name: "Kept Event" });
  const doomed = await createEvent({ name: "Doomed Event" });

  await page.goto(`/events/${doomed.id}`);
  await expect(page.getByRole("heading", { name: "Doomed Event" })).toBeVisible();

  // Cancel leaves the event alone.
  await page.getByRole("button", { name: "Delete event" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Delete this event?" });
  await expect(dialog).toContainText('"Doomed Event"');
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  // Confirming deletes it and returns to the list.
  await page.getByRole("button", { name: "Delete event" }).click();
  await dialog.getByRole("button", { name: "Delete event" }).click();

  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByText("Event deleted")).toBeVisible();
  await expect(page.getByText("Kept Event")).toBeVisible();
  await expect(page.getByText("Doomed Event")).toHaveCount(0);

  // The deleted event's page now reports it as gone.
  await page.goto(`/events/${doomed.id}`);
  await expect(page.getByRole("heading", { name: "Event not found" })).toBeVisible();

  // And it is gone from the dashboard's events and counts. Recent activity still says it was
  // created: deleting an Event keeps its activity log on purpose.
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Kept Event" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Doomed Event" })).toHaveCount(0);
  const totalEvents = page.locator("article").filter({ hasText: "Total Events" });
  await expect(totalEvents.locator("p").first()).toHaveText("1");

  expect(kept.id).not.toBe(doomed.id);
});

test("cannot delete another host's event through the API", async ({
  createEvent,
  playwright,
  baseURL,
}) => {
  const event = await createEvent({ name: "Someone Else's Event" });

  const stranger = await playwright.request.newContext({ baseURL });
  await stranger.post("/api/auth/guest-login");
  const response = await stranger.delete(`/api/events/${event.id}`);
  await stranger.delete("/api/auth/me");
  await stranger.dispose();

  expect(response.status()).toBe(404);
});
