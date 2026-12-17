import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAnalyticsController } from "../controllers/analytics.controllers.js";
import {
  createRequireAuth,
  requireRegistered,
} from "../middlewares/requireAuth.js";

export function createAnalyticsRouter(db: Db, options: AuthOptions) {
  const router = Router({ mergeParams: true });
  const analytics = createAnalyticsController(db);
  const requireAuth = createRequireAuth(db, options);

  router.post(
    "/generate",
    requireAuth,
    requireRegistered,
    analytics.generateEventAnalyticsReport,
  );
  router.get("/report", requireAuth, requireRegistered, analytics.getEventAnalytics);

  return router;
}
