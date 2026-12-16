import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createRecentActivitiesController } from "../controllers/recent-activities.controllers.js";

export function createRecentActivitiesRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const recentActivities = createRecentActivitiesController(db, options);

  router.get("/", recentActivities.getRecentActivities);

  return router;
}
