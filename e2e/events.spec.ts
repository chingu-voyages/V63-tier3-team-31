import { expect, test } from "./fixtures";

test("an authenticated user sees the empty events state from the mock database", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  await page.goto("/events");

  await expect(page.getByRole("heading", { name: "Events", exact: true })).toBeVisible();
  await expect(page.getByText("No events yet")).toBeVisible();
});
