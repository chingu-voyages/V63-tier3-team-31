import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createDashboardController } from "../controllers/dashboard.controller.js";
import { createEventsController } from "../controllers/events.controller.js";
import { createRequireAuth } from "../middlewares/requireAuth.js";

export function createEventsRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const dashboard = createDashboardController(db, options);
  const eventsController = createEventsController(db);
  const requireAuth = createRequireAuth(db, options);

  router.get("/", dashboard.getEvents);
  router.get("/summary", dashboard.getEventsSummary);
  router.get(
    "/:eventId/attendees",
    requireAuth,
    eventsController.getEventAttendees,
  );
  router.get(
    "/:eventId/analytics/metrics",
    requireAuth,
    eventsController.getEventAnalyticsMetrics,
  );
  router.post(
    "/:eventId/analytics/generate",
    requireAuth,
    eventsController.generateEventAnalyticsReport,
  );
  router.post(
    "/:eventId/analytics/report",
    requireAuth,
    eventsController.saveEventAnalytics,
  );
  router.get(
    "/:eventId/analytics/report",
    requireAuth,
    eventsController.getEventAnalytics,
  );
  router.get(
    "/:eventId/attendees/search",
    requireAuth,
    eventsController.searchAttendeeNames,
  );
  router.post(
    "/:eventId/attendees",
    requireAuth,
    eventsController.addEventAttendee,
  );
  router.put(
    "/:eventId/attendees/:attendeeId",
    requireAuth,
    eventsController.editEventAttendee,
  );
  router.post(
    "/:eventId/attendees/:attendeeId/check-in",
    requireAuth,
    eventsController.checkInEventAttendee,
  );
  router.delete(
    "/:eventId/attendees/:attendeeId/check-in",
    requireAuth,
    eventsController.undoCheckInEventAttendee,
  );
  router.get("/:eventId", requireAuth, eventsController.getEventDetails);

  router.get("/", dashboard.getEvents);
  router.get("/summary", dashboard.getEventsSummary);
  router.post("/", requireAuth, eventsController.create);
  router.put("/:id", requireAuth, eventsController.update);
  router.patch("/:id/cancel", requireAuth, eventsController.cancel);
  router.delete("/:id", requireAuth, eventsController.remove);

  return router;
}
