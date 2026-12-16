import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAnalyticsController } from "../controllers/analytics.controllers.js";
import { createRequireAuth } from "../middlewares/requireAuth.js";

export function createAnalyticsRouter(db: Db, options: AuthOptions) {
  const router = Router({ mergeParams: true });
  const analytics = createAnalyticsController(db);
  const requireAuth = createRequireAuth(db, options);

  router.get("/metrics", requireAuth, analytics.getEventAnalyticsMetrics);
  router.post("/generate", requireAuth, analytics.generateEventAnalyticsReport);
  router.post("/report", requireAuth, analytics.saveEventAnalytics);
  router.get("/report", requireAuth, analytics.getEventAnalytics);

  return router;
}
