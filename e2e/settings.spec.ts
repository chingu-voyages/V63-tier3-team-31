import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const PASSWORD = "correct horse battery";
const NEW_PASSWORD = "a brand new passphrase";

/** Tests share one in-memory server, so every account needs its own email. */
function uniqueEmail(label: string) {
  return `${label}-${randomUUID().slice(0, 8)}@example.com`;
}

/** Registers a Host through the API; the page's browser stays signed in as them. */
async function signUp(page: Page, email: string) {
  const response = await page.request.post("/api/auth/register", {
    data: { email, password: PASSWORD, name: "Anna" },
  });
  expect(response.status()).toBe(201);
}

async function logIn(page: Page, email: string, password: string) {
  const response = await page.request.post("/api/auth/login", { data: { email, password } });
  return response.status();
}

test("a Host reaches Settings from the account menu", async ({ page }) => {
  await signUp(page, uniqueEmail("nav"));
  await page.goto("/dashboard");

  const sidebar = page.getByRole("complementary");
  await sidebar.getByRole("button", { name: /account/i }).click();
  await sidebar.getByRole("menuitem", { name: "Settings" }).click();

  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Anna");
});

test("a Host changes their password and logs in with the new one", async ({ page }) => {
  const email = uniqueEmail("password");
  await signUp(page, email);
  await page.goto("/settings/security");

  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm new password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();

  await expect(page.getByText("Password changed. Your other devices have been signed out.")).toBeVisible();
  await expect(page.getByRole("listitem", { name: /on/ }).getByText("This device")).toBeVisible();

  await page.request.delete("/api/auth/me");
  expect(await logIn(page, email, PASSWORD)).toBe(401);
  expect(await logIn(page, email, NEW_PASSWORD)).toBe(200);
});

test("a Host deletes their account and is sent home", async ({ page }) => {
  const email = uniqueEmail("delete");
  await signUp(page, email);
  await page.goto("/settings/account");

  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.getByLabel("Password").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete my account" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Your account has been deleted")).toBeVisible();
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  expect(await logIn(page, email, PASSWORD)).toBe(401);
});
