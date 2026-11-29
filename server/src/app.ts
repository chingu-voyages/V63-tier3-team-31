import express from "express";
import cookieParser from "cookie-parser";
import type { Db } from "./db/types.js";
import type { AuthOptions } from "./helper/sessionCookie.js";
import { createApiRouter } from "./routes/index.js";

/** Builds the Express app around a database, so tests can pass an in-memory one. */
export function createApp(db: Db, options: AuthOptions = { secureCookies: false }) {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

  app.use("/api", createApiRouter(db, options));

  return app;
}
