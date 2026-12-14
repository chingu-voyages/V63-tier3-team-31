import { randomUUID } from "node:crypto";
import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const PASSWORD = "correct horse battery";

/** Tests share one in-memory server, so every account needs its own email. */
function uniqueEmail(label: string) {
  return `${label}-${randomUUID().slice(0, 8)}@example.com`;
}

async function me(request: APIRequestContext) {
  const response = await request.get("/api/auth/me");
  return { status: response.status(), body: await response.json().catch(() => null) };
}

/** Creates a Registered Host through the API, then signs this browser out of it. */
async function registerAccount(request: APIRequestContext, email: string, name = "Anna") {
  const response = await request.post("/api/auth/register", {
    data: { email, password: PASSWORD, name },
  });
  expect(response.status()).toBe(201);
  const { user } = await response.json();
  await request.delete("/api/auth/me");
  return user as { id: string };
}

function authDialog(page: Page) {
  return page.getByRole("dialog");
}

async function fillAuthForm(page: Page, fields: { name?: string; email: string; password: string; confirmPassword?: string }) {
  const dialog = authDialog(page);
  if (fields.name !== undefined) await dialog.getByLabel("Name").fill(fields.name);
  await dialog.getByLabel(/^Email/).fill(fields.email);
  await dialog.getByLabel(/^Password/).fill(fields.password);
  const confirm = dialog.getByLabel(/^Confirm password/);
  if (await confirm.count()) await confirm.fill(fields.confirmPassword ?? fields.password);
}

test.describe("sign up", () => {
  test("a visitor signs up from the home page and stays signed in after a reload", async ({
    page,
  }) => {
    const email = uniqueEmail("visitor");
    await page.goto("/");

    await page.getByRole("button", { name: "Get Started" }).first().click();
    await expect(authDialog(page).getByRole("heading", { name: "Create your account" })).toBeVisible();
    await fillAuthForm(page, { name: "Anna Smith", email, password: PASSWORD });
    await authDialog(page).getByRole("button", { name: "Sign up" }).click();

    await page.waitForURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Welcome, Anna Smith" })).toBeVisible();
    await expect(page.getByText("Guest Mode")).toBeHidden();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Welcome, Anna Smith" })).toBeVisible();

    const current = await me(page.request);
    expect(current.body.user).toMatchObject({ accountType: "registered", email });
  });

  test("validates the form before contacting the server", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Get Started" }).first().click();

    await fillAuthForm(page, { email: "", password: "short" });
    await authDialog(page).getByRole("button", { name: "Sign up" }).click();

    await expect(authDialog(page).getByText("Email is required")).toBeVisible();
    await expect(
      authDialog(page).getByText("Password must be at least 8 characters"),
    ).toBeVisible();
    expect((await me(page.request)).status).toBe(401);
  });

  test("refuses to sign up when the confirmation does not match", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Get Started" }).first().click();

    await fillAuthForm(page, {
      email: uniqueEmail("typo"),
      password: PASSWORD,
      confirmPassword: "correct horse batery",
    });
    await authDialog(page).getByRole("button", { name: "Sign up" }).click();

    await expect(authDialog(page).getByText("Passwords do not match")).toBeVisible();
    expect((await me(page.request)).status).toBe(401);
  });

  test("shows an inline error when the email is already registered", async ({ page }) => {
    const email = uniqueEmail("taken");
    await registerAccount(page.request, email);
    await page.goto("/");

    await page.getByRole("button", { name: "Get Started" }).first().click();
    await fillAuthForm(page, { email, password: PASSWORD });
    await authDialog(page).getByRole("button", { name: "Sign up" }).click();

    await expect(authDialog(page).getByText(/already exists\. Log in instead/)).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("Guest Upgrade", () => {
  test("a Guest signs up and keeps the same identity and their Events", async ({
    page,
    authenticatedUser,
    createEvent,
  }) => {
    const event = await createEvent({ name: "Guest Launch Party" });
    const email = uniqueEmail("upgrade");

    await page.goto("/dashboard");
    await expect(page.getByText("Guest Mode")).toBeVisible();
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(authDialog(page).getByRole("heading", { name: "Save your guest work" })).toBeVisible();
    await expect(authDialog(page).getByRole("button", { name: "Continue as Guest" })).toHaveCount(0);
    await fillAuthForm(page, { name: "Upgraded Host", email, password: PASSWORD });
    await authDialog(page).getByRole("button", { name: "Sign up" }).click();

    await expect(page.getByText("Account created. Your guest data is now saved.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Welcome, Upgraded Host" })).toBeVisible();
    await expect(page.getByText("Guest Mode")).toBeHidden();

    const current = await me(page.request);
    expect(current.body.user).toEqual({
      id: authenticatedUser.id,
      accountType: "registered",
      name: "Upgraded Host",
      email,
      avatarUrl: null,
    });

    await page.goto(`/events/${event.id}`);
    await expect(page.getByText("Guest Launch Party").first()).toBeVisible();
  });

  test("an upgraded Host's Events survive logging out and back in", async ({
    page,
    authenticatedUser: _guest,
    createEvent,
  }) => {
    const event = await createEvent({ name: "Survives Logout" });
    const email = uniqueEmail("survivor");
    const upgrade = await page.request.post("/api/auth/register", {
      data: { email, password: PASSWORD },
    });
    expect(upgrade.status()).toBe(200);

    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("heading", { name: "Log out?" })).toBeVisible();
    await expect(page.getByText(/Your events stay saved/)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
    await page.waitForURL((url) => url.pathname === "/");

    await page.getByRole("button", { name: "Log in" }).first().click();
    await fillAuthForm(page, { email, password: PASSWORD });
    await authDialog(page).getByRole("button", { name: "Log in" }).click();

    await page.waitForURL(/\/dashboard$/);
    await page.goto(`/events/${event.id}`);
    await expect(page.getByText("Survives Logout").first()).toBeVisible();
  });
});

test.describe("log in", () => {
  test("a wrong password shows an error and keeps the visitor signed out", async ({ page }) => {
    const email = uniqueEmail("wrong");
    await registerAccount(page.request, email);
    await page.goto("/");

    await page.getByRole("button", { name: "Log in" }).first().click();
    await expect(authDialog(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await fillAuthForm(page, { email, password: "not the password" });
    await authDialog(page).getByRole("button", { name: "Log in" }).click();

    await expect(authDialog(page).getByRole("alert")).toHaveText("Invalid email or password");
    expect((await me(page.request)).status).toBe(401);
  });

  test("switching from sign-up to log-in keeps the typed email", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Get Started" }).first().click();
    await authDialog(page).getByLabel(/^Email/).fill("keep@example.com");

    await authDialog(page).getByRole("button", { name: "Log in" }).click();

    await expect(authDialog(page).getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(authDialog(page).getByLabel(/^Email/)).toHaveValue("keep@example.com");
    await expect(authDialog(page).getByLabel("Name")).toHaveCount(0);
  });

  test("a Guest logging into an existing account brings their Events along", async ({
    page,
    authenticatedUser: guest,
    createEvent,
  }) => {
    // The account and its own Event are made in a separate browser context.
    const email = uniqueEmail("merge");
    const owner = await page.context().browser()!.newContext({ baseURL: test.info().project.use.baseURL });
    const register = await owner.request.post("/api/auth/register", {
      data: { email, password: PASSWORD, name: "Account Owner" },
    });
    const { user: host } = await register.json();
    await owner.close();

    const guestEvent = await createEvent({ name: "Brought Along" });

    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Account" }).click();
    await page.getByRole("menu").getByRole("button", { name: "Log in" }).click();
    await expect(authDialog(page).getByText(/will move into your account/)).toBeVisible();
    await fillAuthForm(page, { email, password: PASSWORD });
    await authDialog(page).getByRole("button", { name: "Log in" }).click();

    await expect(
      page.getByText("Logged in. Your guest data was added to your account."),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Welcome, Account Owner" })).toBeVisible();

    const current = await me(page.request);
    expect(current.body.user.id).toBe(host.id);
    expect(current.body.user.id).not.toBe(guest.id);

    await page.goto(`/events/${guestEvent.id}`);
    await expect(page.getByText("Brought Along").first()).toBeVisible();
  });
});
