import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAccountRouter } from "./account.routes.js";
import { createAuthRouter } from "./auth.routes.js";
import { createDashboardRouter } from "./dashboard.routes.js";
import { createEventsRouter } from "./events.routes.js";
import { createRecentActivitiesRouter } from "./recent-activities.routes.js";

/** Every route under /api. */
export function createApiRouter(db: Db, options: AuthOptions) {
  const router = Router();

  router.get("/hello", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.use("/auth", createAuthRouter(db, options));
  router.use("/account", createAccountRouter(db, options));
  router.use("/dashboard", createDashboardRouter(db, options));
  router.use("/events", createEventsRouter(db, options));
  router.use("/recent-activities", createRecentActivitiesRouter(db, options));

  return router;
}
