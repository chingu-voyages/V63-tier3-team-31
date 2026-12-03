import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createDashboardController } from "../controllers/dashboard.controller.js";

export function createEventsRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const dashboard = createDashboardController(db, options);

  router.get("/", dashboard.getEvents);
  router.get("/summary", dashboard.getEventsSummary);
  router.get("/:id", dashboard.getEventById);

  return router;
}
