import { expect, test } from "./fixtures";

test("shows mobile navigation and attendee cards on a narrow viewport", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Mobile Layout E2E" });
  await createAttendee(event.id, {
    name: "Mobile Attendee",
    email: "mobile-attendee@example.com",
    promotionalSource: "Website",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/events/${event.id}`);

  const navigation = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Events" })).toBeVisible();

  const attendeeCard = page
    .getByRole("article")
    .filter({ hasText: "Mobile Attendee" });
  await expect(attendeeCard).toBeVisible();
  await expect(attendeeCard).toContainText("mobile-attendee@example.com");
  await expect(attendeeCard).toContainText("Website");
  await expect(page.locator("table")).toBeHidden();
});
