import { expect, test } from "./fixtures";

test("suggests and filters attendees with case-, accent-, and whitespace-insensitive search", async ({
  authenticatedUser,
  page,
  createEvent,
  createAttendee,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Attendee Search E2E" });
  await createAttendee(event.id, {
    name: "José Alvarez",
    email: "jose@example.com",
  });
  await createAttendee(event.id, {
    name: "María Gomez",
    email: "maria@example.com",
  });

  await page.goto(`/events/${event.id}`);
  const search = page.getByRole("combobox", { name: "Search attendees" });
  await search.fill("  JOSE  ");

  const joseSuggestion = page.getByRole("option", { name: "José Alvarez" });
  await expect(joseSuggestion).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");

  const table = page.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("row").filter({ hasText: "José Alvarez" })).toBeVisible();
  await expect(table.getByRole("row").filter({ hasText: "María Gomez" })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear attendee search" }).click();
  await search.fill("no matching attendee");
  await expect(
    page.getByText("No matching results found. Please try a different keyword"),
  ).toBeVisible();
});

test("keeps the search input to 100 characters and skips empty searches", async ({
  authenticatedUser,
  page,
  createEvent,
}) => {
  expect(authenticatedUser.accountType).toBe("guest");
  const event = await createEvent({ name: "Attendee Search Limit E2E" });
  const searchRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/attendees/search")) {
      searchRequests.push(request.url());
    }
  });

  await page.goto(`/events/${event.id}`);
  const search = page.getByRole("combobox", { name: "Search attendees" });
  await expect(search).toHaveValue("");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  expect(searchRequests).toHaveLength(0);

  await search.click();
  await search.pressSequentially("a".repeat(101));
  await expect(search).toHaveValue("a".repeat(100));
  await expect(
    page.getByText("No matching results found. Please try a different keyword"),
  ).toBeVisible();
  const lastSearchUrl =
    searchRequests.at(-1) ?? "";
  expect(new URL(lastSearchUrl).searchParams.get("q")?.length).toBe(100);
});
