import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createDashboardController } from "../controllers/dashboard.controller.js";

export function createDashboardRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const dashboard = createDashboardController(db, options);

  router.get("/", dashboard.getDashboard);

  return router;
}
