import { afterEach, describe, expect, it } from "@jest/globals";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const MIGRATIONS = path.resolve(process.cwd(), "drizzle");
const TAG = "0006_replace_event_status_with_is_cancelled";

/** A copy of the migrations folder that stops just before `TAG`. */
function migrationsBefore(tag: string) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "migrations-"));
  cpSync(MIGRATIONS, dir, { recursive: true });
  const journalPath = path.join(dir, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));
  const index = journal.entries.findIndex((e: { tag: string }) => e.tag === tag);
  journal.entries = journal.entries.slice(0, index);
  writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}

let client: PGlite | undefined;
let tempDir: string | undefined;

afterEach(async () => {
  if (client && !client.closed) await client.close();
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
});

describe(`migration ${TAG}`, () => {
  it("keeps cancelled Events cancelled and drops the stored status", async () => {
    client = new PGlite();
    const db = drizzle(client);
    tempDir = migrationsBefore(TAG);
    await migrate(db, { migrationsFolder: tempDir });

    const { rows: [user] } = await client.query<{ id: string }>(
      `insert into users default values returning id`,
    );
    for (const [name, status] of [
      ["was upcoming", "upcoming"],
      ["was ongoing", "ongoing"],
      ["was completed", "completed"],
      ["was cancelled", "cancelled"],
    ]) {
      await client.query(
        `insert into events (user_id, name, description, event_type, start_at, end_at,
           expected_attendance, ticket_price, currency, status)
         values ($1, $2, 'd', 'physical', now(), now() + interval '1 hour', 1, 0, 'USD', $3)`,
        [user.id, name, status],
      );
    }

    await migrate(db, { migrationsFolder: MIGRATIONS });

    const { rows } = await client.query<{ name: string; is_cancelled: boolean }>(
      `select name, is_cancelled from events order by name`,
    );
    expect(rows).toEqual([
      { name: "was cancelled", is_cancelled: true },
      { name: "was completed", is_cancelled: false },
      { name: "was ongoing", is_cancelled: false },
      { name: "was upcoming", is_cancelled: false },
    ]);

    const { rows: columns } = await client.query(
      `select 1 from information_schema.columns where table_name = 'events' and column_name = 'status'`,
    );
    expect(columns).toHaveLength(0);
    const { rows: types } = await client.query(
      `select 1 from pg_type where typname = 'event_status'`,
    );
    expect(types).toHaveLength(0);
  });
});
