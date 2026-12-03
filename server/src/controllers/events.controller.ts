import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { getHost } from "../middlewares/requireAuth.js";
import { createEvent } from "../services/event.service.js";
import { validateCreateEvent } from "../validators/createEvent.validator.js";

export function createEventsController(db: Db) {
  /**
   * POST /api/events: Creates an Event for the signed-in Host (mount after requireAuth).
   * 201 with `{ event }`, or 400 with `fields` mapping each invalid field to its message.
   */
  async function create(req: Request, res: Response) {
    const result = validateCreateEvent(req.body);
    if (!result.ok) {
      res.status(400).json({
        error: "Please check the highlighted fields",
        fields: result.errors,
      });
      return;
    }

    try {
      const event = await createEvent(db, getHost(res).id, result.value);
      res.status(201).json({ event });
    } catch (error) {
      console.error("create event failed", error);
      res.status(500).json({ error: "Could not create the event" });
    }
  }

  return { create };
}
