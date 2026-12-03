import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { getHost } from "../middlewares/requireAuth.js";
import { createEvent, deleteEvent } from "../services/event.service.js";
import { validateCreateEvent } from "../validators/createEvent.validator.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  /**
   * DELETE /api/events/:id: Deletes one of the signed-in Host's Events (mount after requireAuth).
   * 204 on success. 404 when the id is malformed, unknown, or belongs to another Host,
   * so Hosts cannot probe which Event ids exist.
   */
  async function remove(req: Request, res: Response) {
    const id = String(req.params.id);
    if (!UUID_PATTERN.test(id)) {
      res.status(404).json({ error: "Event not found" });
      return;
    }

    try {
      const deleted = await deleteEvent(db, getHost(res).id, id);
      if (!deleted) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      res.status(204).end();
    } catch (error) {
      console.error("delete event failed", error);
      res.status(500).json({ error: "Could not delete the event" });
    }
  }

  return { create, remove };
}
