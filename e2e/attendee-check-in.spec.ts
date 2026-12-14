import { expect, test } from "./fixtures";

test("checks in an attendee and keeps the saved state after reload", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Check-in E2E" });
  const attendee = await createAttendee(event.id, {
    name: "Check-in Attendee",
    email: "check-in@example.com",
  });

  await page.goto(`/events/${event.id}`);
  const checkInButton = page.getByRole("button", {
    name: `Check in ${attendee.name}`,
  });
  await expect(checkInButton).toBeEnabled();
  await checkInButton.click();

  await expect(page.getByText("Attendee checked in")).toBeVisible();
  const checkedInButton = page.getByRole("button", {
    name: `${attendee.name} is checked in`,
  });
  await expect(checkedInButton).toBeDisabled();
  await expect(
    page.getByRole("row").filter({ hasText: attendee.email! }),
  ).toContainText("Checked in");

  await page.reload();
  await expect(
    page.getByRole("button", { name: `${attendee.name} is checked in` }),
  ).toBeDisabled();

  const response = await page.request.get(
    new URL(`/api/events/${event.id}/attendees`, page.url()).toString(),
  );
  expect(response.ok()).toBe(true);
  const payload = (await response.json()) as {
    attendees: { id: string; checkedIn: boolean; checkedInAt: string | null }[];
  };
  expect(payload.attendees).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: attendee.id,
        checkedIn: true,
        checkedInAt: expect.any(String),
      }),
    ]),
  );
});
