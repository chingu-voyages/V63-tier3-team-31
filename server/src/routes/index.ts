import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAccountRouter } from "./account.routes.js";
import { createAuthRouter } from "./auth.routes.js";
import { createAnalyticsRouter } from "./analytics.routes.js";
import { createAttendeesRouter } from "./attendees.routes.js";
import { createEventsRouter } from "./events.routes.js";
import { createRecentActivitiesRouter } from "./recent-activities.routes.js";

/** Every route under /api. */
export function createApiRouter(db: Db, options: AuthOptions) {
  const router = Router();

  router.use("/auth", createAuthRouter(db, options));
  router.use("/account", createAccountRouter(db, options));
  router.use(
    "/events/:eventId/attendees",
    createAttendeesRouter(db, options),
  );
  router.use(
    "/events/:eventId/analytics",
    createAnalyticsRouter(db, options),
  );
  router.use("/events", createEventsRouter(db, options));
  router.use("/recent-activities", createRecentActivitiesRouter(db, options));

  return router;
}
