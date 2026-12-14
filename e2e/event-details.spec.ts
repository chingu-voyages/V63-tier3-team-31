import { expect, test } from "./fixtures";

test("shows event details, metrics, attendees, and returns to the events list", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  const event = await createEvent({
    name: "Event Details E2E",
    venue: "Details Hall",
    expectedAttendance: 80,
  });
  const attendee = await createAttendee(event.id, {
    name: "Details Attendee",
    email: "details-attendee@example.com",
    promotionalSource: "Referral",
  });

  await page.goto(`/events/${event.id}`);

  await expect(
    page.getByRole("heading", { name: "Event Details", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await expect(page.getByText("Details Hall", { exact: true })).toBeVisible();
  await expect(page.getByText("Expected Attendees", { exact: true })).toBeVisible();
  await expect(page.getByText("Registered Attendees", { exact: true })).toBeVisible();
  await expect(page.getByText("Ticket Price", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Attendees" })).toBeVisible();

  const attendeeRow = page.getByRole("row").filter({ hasText: attendee.email! });
  await expect(attendeeRow).toContainText(attendee.name);
  await expect(attendeeRow).toContainText("Referral");

  await page.getByRole("link", { name: "Back to Events" }).click();
  await expect(page).toHaveURL(/\/events$/);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
});
