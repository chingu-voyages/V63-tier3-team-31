import { expect, test } from "./fixtures";

test("/ renders the Home page", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Streamline your Corporate Events" }),
  ).toBeVisible();
});

test("an unauthenticated visitor is redirected from /events to /", async ({ page }) => {
  await page.goto("/events");

  await page.waitForURL((url) => url.pathname === "/");
  await expect(
    page.getByRole("heading", { name: "Streamline your Corporate Events" }),
  ).toBeVisible();
});

test("the authenticated-user fixture can open /dashboard", async ({
  authenticatedUser,
  page,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");

  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Welcome, Guest" })).toBeVisible();
});
