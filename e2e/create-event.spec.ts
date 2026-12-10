import { Buffer } from "node:buffer";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const TEST_IMAGE_URL = "https://test-images.e2e/event.png";
const TEST_IMAGE_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAARSURBVBhXY0hO+/gfhBlgDABdWArl1lnU5gAAAABJRU5ErkJggg==",
  "base64",
);

function futureDate(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function openDashboardAndCreateEvent(page: Page) {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Welcome, Guest" })).toBeVisible();
  await page.getByRole("button", { name: "Create an Event" }).first().click();

  const dialog = page.getByRole("dialog", { name: "Create an Event" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("opens Create an Event from the Dashboard", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  const dialog = await openDashboardAndCreateEvent(page);

  await expect(
    dialog.getByRole("heading", { name: "Create an Event" }),
  ).toBeVisible();
  await expect(dialog.getByLabel("Event Name")).toBeVisible();
});

test("shows required-field validation when the form is submitted empty", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  const dialog = await openDashboardAndCreateEvent(page);
  await dialog.getByRole("button", { name: "Create Event", exact: true }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "Please fix the highlighted fields before submitting.",
  );
  await expect(dialog.getByText("This is a required field")).toHaveCount(9);
  await expect(dialog.getByLabel("Event Name")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(dialog).toBeVisible();
});

test("creates a valid event with a local image, shows success, closes, and saves it", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  let imageRequests = 0;
  await page.route(TEST_IMAGE_URL, async (route) => {
    imageRequests += 1;
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TEST_IMAGE_BYTES,
    });
  });

  const eventName = "E2E Dashboard Event";
  const venue = "E2E Test Hall";

  const dialog = await openDashboardAndCreateEvent(page);
  await dialog.getByLabel("Event Name").fill(eventName);
  await dialog.getByLabel("Event Venue").fill(venue);
  await dialog.getByLabel("Event Date").fill(futureDate(7));
  await dialog.getByLabel("Start Time").fill("10:00");
  await dialog.getByLabel("End Time").fill("12:00");
  await dialog.getByLabel("Expected Attendees").fill("75");
  await dialog.getByLabel("Ticket Price").fill("12.50");
  await dialog.getByLabel("Event Type").selectOption("physical");
  await dialog
    .getByLabel("Event Description")
    .fill("A valid event created by the E2E suite.");
  await dialog.getByLabel("Event Image URL").fill(TEST_IMAGE_URL);

  await dialog.getByRole("button", { name: "Create Event", exact: true }).click();

  await expect(page.getByText("Event created successfully")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: eventName })).toBeVisible();
  await expect(page.getByText(venue)).toBeVisible();
  expect(imageRequests).toBeGreaterThan(0);

  const response = await page.request.get(
    new URL("/api/events", page.url()).toString(),
  );
  expect(response.ok()).toBe(true);

  const payload = (await response.json()) as {
    events: { name: string; venue: string | null; imageUrl: string | null }[];
  };
  expect(payload.events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: eventName,
        venue,
        imageUrl: TEST_IMAGE_URL,
      }),
    ]),
  );
});

test("creates a virtual event without a venue, and has no status field", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  await page.route(TEST_IMAGE_URL, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TEST_IMAGE_BYTES }),
  );

  const dialog = await openDashboardAndCreateEvent(page);
  await expect(dialog.getByLabel("Event Status")).toHaveCount(0);
  await expect(dialog.getByLabel("Event Type")).toHaveValue("physical");

  await dialog.getByLabel("Event Name").fill("E2E Virtual Event");
  await dialog.getByLabel("Event Type").selectOption("virtual");
  await dialog.getByLabel("Event Date").fill(futureDate(3));
  await dialog.getByLabel("Start Time").fill("09:00");
  await dialog.getByLabel("End Time").fill("10:00");
  await dialog.getByLabel("Expected Attendees").fill("20");
  await dialog.getByLabel("Ticket Price").fill("0");
  await dialog.getByLabel("Event Description").fill("An online session.");
  await dialog.getByLabel("Event Image URL").fill(TEST_IMAGE_URL);
  await dialog.getByRole("button", { name: "Create Event", exact: true }).click();

  await expect(page.getByText("Event created successfully")).toBeVisible();

  const response = await page.request.get(
    new URL("/api/events", page.url()).toString(),
  );
  const payload = (await response.json()) as {
    events: { name: string; eventType: string; venue: string | null; status: string }[];
  };
  expect(payload.events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "E2E Virtual Event",
        eventType: "virtual",
        venue: null,
        status: "upcoming",
      }),
    ]),
  );
});
