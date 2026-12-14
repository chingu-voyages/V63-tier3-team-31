import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { and, asc, eq, sql } from "drizzle-orm";
import { events } from "../db/schema/events.js";
import { users } from "../db/schema/users.js";
import { eventStatusAt } from "../helper/eventStatus.js";
import { createTestDb } from "./createTestDb.js";

type TestDb = Awaited<ReturnType<typeof createTestDb>>;

const NOW = new Date("2026-06-15T12:00:00.000Z");
const SECOND = 1000;
const HOUR = 60 * 60 * SECOND;

let testDb: TestDb;
let userId: string;

beforeEach(async () => {
  testDb = await createTestDb();
  const [user] = await testDb.db.insert(users).values({}).returning();
  userId = user.id;
});

afterEach(async () => {
  await testDb.close();
});

async function addEvent(
  name: string,
  startAt: Date,
  endAt: Date,
  status: "upcoming" | "ongoing" | "completed" | "cancelled" = "upcoming",
) {
  await testDb.db.insert(events).values({
    userId,
    name,
    description: `${name} description`,
    eventType: "physical",
    startAt,
    endAt,
    expectedAttendance: 10,
    ticketPrice: "0.00",
    currency: "USD",
    isCancelled: status === "cancelled",
  });
}

async function statusesAtNow() {
  return testDb.db
    .select({
      name: events.name,
      status: eventStatusAt(NOW),
    })
    .from(events)
    .where(eq(events.userId, userId))
    .orderBy(asc(events.name));
}

describe("eventStatusAt", () => {
  it("returns upcoming before startAt", async () => {
    await addEvent(
      "before start",
      new Date(NOW.getTime() + SECOND),
      new Date(NOW.getTime() + HOUR),
    );

    await expect(statusesAtNow()).resolves.toEqual([
      { name: "before start", status: "upcoming" },
    ]);
  });

  it("returns ongoing at the startAt boundary", async () => {
    await addEvent(
      "at start",
      NOW,
      new Date(NOW.getTime() + SECOND),
    );

    await expect(statusesAtNow()).resolves.toEqual([
      { name: "at start", status: "ongoing" },
    ]);
  });

  it("returns ongoing before the endAt boundary", async () => {
    await addEvent(
      "before end",
      new Date(NOW.getTime() - SECOND),
      new Date(NOW.getTime() + SECOND),
    );

    await expect(statusesAtNow()).resolves.toEqual([
      { name: "before end", status: "ongoing" },
    ]);
  });

  it("returns completed at the endAt boundary", async () => {
    await addEvent(
      "at end",
      new Date(NOW.getTime() - HOUR),
      NOW,
    );

    await expect(statusesAtNow()).resolves.toEqual([
      { name: "at end", status: "completed" },
    ]);
  });

  it("returns completed after the endAt boundary", async () => {
    await addEvent(
      "after end",
      new Date(NOW.getTime() - HOUR),
      new Date(NOW.getTime() - SECOND),
    );

    await expect(statusesAtNow()).resolves.toEqual([
      { name: "after end", status: "completed" },
    ]);
  });

  it("keeps cancelled events cancelled even when timestamps say ongoing", async () => {
    await addEvent(
      "cancelled event",
      new Date(NOW.getTime() - HOUR),
      new Date(NOW.getTime() + HOUR),
      "cancelled",
    );

    await expect(statusesAtNow()).resolves.toEqual([
      { name: "cancelled event", status: "cancelled" },
    ]);
  });

  it("supports filtering, counting, and sorting derived statuses", async () => {
    await addEvent(
      "upcoming event",
      new Date(NOW.getTime() + HOUR),
      new Date(NOW.getTime() + 2 * HOUR),
    );
    await addEvent(
      "ongoing event",
      new Date(NOW.getTime() - HOUR),
      new Date(NOW.getTime() + HOUR),
    );
    await addEvent(
      "completed event",
      new Date(NOW.getTime() - 2 * HOUR),
      new Date(NOW.getTime() - HOUR),
    );
    await addEvent(
      "cancelled event",
      new Date(NOW.getTime() - HOUR),
      new Date(NOW.getTime() + HOUR),
      "cancelled",
    );

    const status = eventStatusAt(NOW);
    const completed = await testDb.db
      .select({ name: events.name })
      .from(events)
      .where(and(eq(events.userId, userId), eq(status, "completed")))
      .orderBy(asc(events.name));

    expect(completed).toEqual([{ name: "completed event" }]);

    const [counts] = await testDb.db
      .select({
        ongoing: sql<number>`count(*) filter (where ${status} = 'ongoing')`.mapWith(
          Number,
        ),
        completed:
          sql<number>`count(*) filter (where ${status} = 'completed')`.mapWith(
            Number,
          ),
      })
      .from(events)
      .where(eq(events.userId, userId));

    expect(counts).toEqual({ ongoing: 1, completed: 1 });

    const sorted = await testDb.db
      .select({
        name: events.name,
        status,
      })
      .from(events)
      .where(eq(events.userId, userId))
      .orderBy(asc(status), asc(events.name));

    expect(sorted.map((event) => event.status)).toEqual([
      "cancelled",
      "completed",
      "ongoing",
      "upcoming",
    ]);
  });
});
