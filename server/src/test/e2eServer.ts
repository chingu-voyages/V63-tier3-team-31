import { createApp } from "../app.js";
import { createTestDb } from "./createTestDb.js";

if (process.env.NODE_ENV !== "test") {
  throw new Error("The E2E server must run with NODE_ENV=test");
}

if (process.env.DATABASE_URL) {
  throw new Error("The E2E server uses in-memory PGlite, not DATABASE_URL");
}

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("The E2E server PORT must be a valid TCP port");
}

async function start() {
  const testDb = await createTestDb();
  const server = createApp(testDb.db).listen(port, "127.0.0.1", () => {
    console.log(`E2E server listening on http://127.0.0.1:${port}`);
  });

  function shutdown() {
    server.close((serverError) => {
      if (serverError) {
        console.error("Could not close the E2E server", serverError);
        process.exitCode = 1;
      }

      void testDb.close().catch((databaseError: unknown) => {
        console.error(
          "Could not close the in-memory E2E database",
          databaseError,
        );
        process.exitCode = 1;
      });
    });
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

void start();
