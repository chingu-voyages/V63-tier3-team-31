import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

type Cleanup = (action: () => Promise<void> | void) => void;

async function continueAsGuest(
  page: Page,
  context: BrowserContext,
  baseURL: string | undefined,
  cleanup: Cleanup,
) {
  if (!baseURL) throw new Error("Playwright baseURL must be configured");

  await page.goto("/");
  await page
    .locator("#home")
    .getByRole("button", { name: "Continue as Guest" })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Welcome, Guest" })).toBeVisible();

  cleanup(async () => {
    const response = await context.request.delete(
      new URL("/api/auth/me", baseURL).toString(),
    );
    if (!response.ok()) {
      throw new Error(`Could not clean up the guest session (${response.status()})`);
    }
  });
}

test("guest can cancel logout without losing their session", async ({
  page,
  context,
  baseURL,
  cleanup,
}) => {
  await continueAsGuest(page, context, baseURL, cleanup);

  await page.getByRole("button", { name: "Log out as Guest" }).click();
  const dialog = page.getByRole("dialog", { name: "Log out as Guest?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Welcome, Guest" })).toBeVisible();
});

test("confirming guest logout signs out and protects the dashboard", async ({
  page,
  context,
  baseURL,
  cleanup,
}) => {
  await continueAsGuest(page, context, baseURL, cleanup);

  await page.getByRole("button", { name: "Log out as Guest" }).click();
  const dialog = page.getByRole("dialog", { name: "Log out as Guest?" });
  await dialog.getByRole("button", { name: "Logout as Guest" }).click();

  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: "Streamline your Corporate Events" }),
  ).toBeVisible();

  await page.goto("/dashboard");
  await expect(page).toHaveURL("/");
});
