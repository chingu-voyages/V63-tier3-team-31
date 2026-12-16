import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createAttendeesController } from "../controllers/attendees.controllers.js";
import { createRequireAuth } from "../middlewares/requireAuth.js";

export function createAttendeesRouter(db: Db, options: AuthOptions) {
  const router = Router({ mergeParams: true });
  const attendees = createAttendeesController(db);
  const requireAuth = createRequireAuth(db, options);

  router.get("/", requireAuth, attendees.getEventAttendees);
  router.get("/search", requireAuth, attendees.searchAttendeeNames);
  router.post("/", requireAuth, attendees.addEventAttendee);
  router.put("/:attendeeId", requireAuth, attendees.editEventAttendee);
  router.post(
    "/:attendeeId/check-in",
    requireAuth,
    attendees.checkInEventAttendee,
  );
  router.delete(
    "/:attendeeId/check-in",
    requireAuth,
    attendees.undoCheckInEventAttendee,
  );

  return router;
}
