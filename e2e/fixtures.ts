import { expect, test as base } from "@playwright/test";

type E2EUser = {
  id: string;
  accountType: "guest" | "registered";
  name: string | null;
  email: string | null;
};

type CleanupAction = () => Promise<void> | void;
type TestFixtures = {
  cleanup: (action: CleanupAction) => void;
  authenticatedUser: E2EUser;
};

function isE2EUser(value: unknown): value is E2EUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "accountType" in value &&
    (value.accountType === "guest" || value.accountType === "registered") &&
    "name" in value &&
    (typeof value.name === "string" || value.name === null) &&
    "email" in value &&
    (typeof value.email === "string" || value.email === null)
  );
}

export const test = base.extend<TestFixtures>({
  cleanup: async ({}, use) => {
    const actions: CleanupAction[] = [];

    try {
      await use((action) => actions.push(action));
    } finally {
      const errors: unknown[] = [];
      for (const action of actions.reverse()) {
        try {
          await action();
        } catch (error) {
          errors.push(error);
        }
      }

      if (errors.length > 0) {
        throw new AggregateError(errors, "Playwright fixture cleanup failed");
      }
    }
  },
  authenticatedUser: async ({ context, baseURL, cleanup }, use) => {
    if (!baseURL) {
      throw new Error("Playwright baseURL must be configured");
    }

    const apiURL = new URL("/api/auth/guest-login", baseURL).toString();
    const response = await context.request.post(apiURL);
    if (!response.ok()) {
      throw new Error(`Could not create an authenticated test user: ${response.status()}`);
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("user" in payload) ||
      !isE2EUser(payload.user)
    ) {
      throw new Error("Guest-login returned an invalid test user");
    }

    cleanup(async () => {
      const signOut = await context.request.delete(
        new URL("/api/auth/me", baseURL).toString(),
      );
      if (!signOut.ok()) {
        throw new Error(`Could not clean up the test user: ${signOut.status()}`);
      }
    });

    await use(payload.user);
  },
});

export { expect };
