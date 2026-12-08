import { expect, test } from "./fixtures";

function registeredCount(page: import("@playwright/test").Page) {
  const metric = page
    .locator("section")
    .filter({ has: page.getByText("Registered Attendees", { exact: true }) });
  return metric.locator("p").first();
}

async function openAddAttendee(page: import("@playwright/test").Page, eventId: string) {
  await page.goto(`/events/${eventId}`);
  await page.getByRole("button", { name: "Add Attendee" }).click();
  return page.getByRole("dialog", { name: "Add Attendee" });
}

test("adds an attendee and refreshes the list and registered count", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Add Attendee E2E" });

  await openAddAttendee(page, event.id);
  const dialog = page.getByRole("dialog", { name: "Add Attendee" });
  await dialog.getByLabel("Name").fill("New Attendee");
  await dialog.getByLabel("Email address").fill("new-attendee@example.com");
  await dialog.getByLabel("Promotional source").selectOption("Referral");
  await dialog.getByRole("button", { name: "Add Attendee", exact: true }).click();

  await expect(page.getByText("Attendee added successfully")).toBeVisible();
  await expect(registeredCount(page)).toHaveText("1");
  let attendeeRow = page
    .getByRole("row")
    .filter({ hasText: "new-attendee@example.com" });
  await expect(attendeeRow).toContainText("New Attendee");
  await expect(attendeeRow).toContainText("Referral");
  await expect(attendeeRow).toContainText("Not checked in");
  await expect(attendeeRow.getByText(/^REG-/)).toBeVisible();

  await page.reload();
  await expect(registeredCount(page)).toHaveText("1");
  attendeeRow = page
    .getByRole("row")
    .filter({ hasText: "new-attendee@example.com" });
  await expect(attendeeRow).toContainText("New Attendee");
});

test("shows required and invalid-email validation", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Attendee Validation E2E" });

  const dialog = await openAddAttendee(page, event.id);
  await dialog.getByRole("button", { name: "Add Attendee", exact: true }).click();
  await expect(dialog.getByText("This is a required field")).toHaveCount(2);

  await dialog.getByLabel("Name").fill("Valid Name");
  await dialog.getByLabel("Email address").fill("not-an-email");
  await dialog.getByRole("button", { name: "Add Attendee", exact: true }).click();
  await expect(dialog.getByText("Enter a valid email address")).toBeVisible();
});

test("allows an empty promotional source and rejects duplicate attendees", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Attendee Duplicate E2E" });
  await createAttendee(event.id, {
    name: "Existing Attendee",
    email: "existing@example.com",
  });

  const dialog = await openAddAttendee(page, event.id);
  await dialog.getByLabel("Name").fill("Optional Source Attendee");
  await dialog.getByLabel("Email address").fill("optional@example.com");
  await dialog.getByRole("button", { name: "Add Attendee", exact: true }).click();
  await expect(page.getByText("Attendee added successfully")).toBeVisible();

  await page.getByRole("button", { name: "Add Attendee" }).click();
  const duplicateDialog = page.getByRole("dialog", { name: "Add Attendee" });
  await duplicateDialog.getByLabel("Name").fill("Existing Attendee");
  await duplicateDialog.getByLabel("Email address").fill("another@example.com");
  await duplicateDialog
    .getByRole("button", { name: "Add Attendee", exact: true })
    .click();
  await expect(duplicateDialog.getByRole("alert")).toContainText(
    "This attendee has been registered for the event",
  );
});
