import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createDashboardController } from "../controllers/dashboard.controller.js";
import { createEventsController } from "../controllers/events.controller.js";
import { createRequireSession } from "../middlewares/requireSession.js";
import { createRequireAuth } from "../middlewares/requireAuth.js";

export function createEventsRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const dashboard = createDashboardController(db, options);
  const eventsController = createEventsController(db);
  const requireSession = createRequireSession(db, options);

  router.get("/", dashboard.getEvents);
  router.get("/summary", dashboard.getEventsSummary);
  router.get(
    "/:eventId/attendees",
    requireSession,
    eventsController.getEventAttendees,
  );
  router.get("/:eventId", requireSession, eventsController.getEventDetails);
  const requireAuth = createRequireAuth(db, options);

  router.get("/", dashboard.getEvents);
  router.get("/summary", dashboard.getEventsSummary);
  router.get("/:id", dashboard.getEventById);
  router.post("/", requireAuth, eventsController.create);
  router.delete("/:id", requireAuth, eventsController.remove);

  return router;
}
