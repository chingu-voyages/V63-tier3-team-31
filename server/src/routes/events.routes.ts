import { Router } from "express";
import type { Db } from "../db/types.js";
import type { AuthOptions } from "../helper/sessionCookie.js";
import { createEventsController } from "../controllers/events.controllers.js";
import { createRequireAuth } from "../middlewares/requireAuth.js";

export function createEventsRouter(db: Db, options: AuthOptions) {
  const router = Router();
  const events = createEventsController(db, options);
  const requireAuth = createRequireAuth(db, options);

  router.get("/", events.getEvents);
  router.get("/summary", events.getEventsSummary);
  router.get("/:eventId", requireAuth, events.getEventDetails);
  router.post("/", requireAuth, events.create);
  router.put("/:id", requireAuth, events.update);
  router.patch("/:id/cancel", requireAuth, events.cancel);
  router.delete("/:id", requireAuth, events.remove);

  return router;
}
