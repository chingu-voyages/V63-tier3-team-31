import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { getHost } from "../middlewares/requireAuth.js";
import {
  checkInAttendee,
  createAttendee,
  editAttendee,
  loadEventAttendees,
  searchEventAttendeeNames,
  undoCheckInAttendee,
} from "../services/event.service.js";
import {
  DUPLICATE_ATTENDEE,
  validateCreateAttendee,
} from "../validators/createAttendee.validator.js";
import { validateEditAttendee } from "../validators/editAttendee.validator.js";
import { isUuid, parsePositiveInteger } from "../helper/requestValidation.js";

export function createAttendeesController(db: Db) {
  async function getEventAttendees(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const page = parsePositiveInteger(req.query.page, 1);
      const limit = parsePositiveInteger(req.query.limit, 10);
      if (page === null || limit === null) {
        res.status(400).json({
          error: "Page and limit must be positive integers",
        });
        return;
      }

      const offset = (page - 1) * limit;
      if (!Number.isSafeInteger(offset)) {
        res.status(400).json({ error: "Page and limit are too large" });
        return;
      }

      const attendeeId = req.query.attendeeId;
      if (
        attendeeId !== undefined &&
        (typeof attendeeId !== "string" || !isUuid(attendeeId))
      ) {
        res.status(400).json({ error: "Attendee ID must be a valid UUID" });
        return;
      }

      const eventAttendees = await loadEventAttendees(
        db,
        getHost(res).id,
        eventId,
        limit,
        offset,
        attendeeId,
      );
      if (!eventAttendees) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.status(200).json({
        attendees: eventAttendees.attendees,
        pagination: {
          page,
          limit,
          totalItems: eventAttendees.totalItems,
          totalPages: Math.ceil(eventAttendees.totalItems / limit),
        },
      });
    } catch (error) {
      console.error("get event attendees failed", error);
      res.status(500).json({ error: "Could not load event attendees" });
    }
  }

  async function searchAttendeeNames(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const rawSearchTerm = req.query.q;
      if (typeof rawSearchTerm !== "string") {
        res.status(400).json({ error: "Search keyword is required" });
        return;
      }

      const searchTerm = rawSearchTerm.trim();
      if (!searchTerm) {
        res.status(400).json({ error: "Search keyword is required" });
        return;
      }
      if (searchTerm.length > 100) {
        res.status(400).json({
          error: "Search keyword must be 100 characters or fewer",
        });
        return;
      }

      const suggestions = await searchEventAttendeeNames(
        db,
        getHost(res).id,
        eventId,
        searchTerm,
      );
      if (!suggestions) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.status(200).json({ suggestions });
    } catch (error) {
      console.error("search event attendee names failed", error);
      res.status(500).json({ error: "Could not search event attendees" });
    }
  }

  async function addEventAttendee(req: Request, res: Response) {
    const { eventId } = req.params;
    if (typeof eventId !== "string" || !isUuid(eventId)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }

    const result = validateCreateAttendee(req.body);
    if (!result.ok) {
      res.status(400).json({
        error: "Please check the highlighted fields",
        fields: result.errors,
      });
      return;
    }

    try {
      const created = await createAttendee(
        db,
        getHost(res).id,
        eventId,
        result.value,
      );
      if (created.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (created.kind === "duplicate") {
        res.status(409).json({ error: DUPLICATE_ATTENDEE });
        return;
      }

      res.status(201).json({ attendee: created.attendee });
    } catch (error) {
      console.error("add event attendee failed", error);
      res.status(500).json({ error: "Could not add event attendee" });
    }
  }

  async function editEventAttendee(req: Request, res: Response) {
    const { eventId, attendeeId } = req.params;
    if (typeof eventId !== "string" || !isUuid(eventId)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }
    if (typeof attendeeId !== "string" || !isUuid(attendeeId)) {
      res.status(400).json({ error: "Attendee ID must be a valid UUID" });
      return;
    }

    const result = validateEditAttendee(req.body);
    if (!result.ok) {
      res.status(400).json({
        error: "Please check the highlighted fields",
        fields: result.errors,
      });
      return;
    }

    try {
      const updated = await editAttendee(
        db,
        getHost(res).id,
        eventId,
        attendeeId,
        result.value,
      );
      if (updated.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (updated.kind === "attendee_not_found") {
        res.status(404).json({ error: "Attendee not found" });
        return;
      }
      if (updated.kind === "duplicate") {
        res.status(409).json({ error: DUPLICATE_ATTENDEE });
        return;
      }

      res.status(200).json({
        message: "Attendee updated successfully",
        attendee: updated.attendee,
      });
    } catch (error) {
      console.error("edit event attendee failed", error);
      res.status(500).json({ error: "Could not update attendee" });
    }
  }

  async function checkInEventAttendee(req: Request, res: Response) {
    const { eventId, attendeeId } = req.params;
    if (typeof eventId !== "string" || !isUuid(eventId)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }
    if (typeof attendeeId !== "string" || !isUuid(attendeeId)) {
      res.status(400).json({ error: "Attendee ID must be a valid UUID" });
      return;
    }

    try {
      const result = await checkInAttendee(
        db,
        getHost(res).id,
        eventId,
        attendeeId,
      );
      if (result.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (result.kind === "attendee_not_found") {
        res.status(404).json({ error: "Attendee not found" });
        return;
      }

      res.status(200).json({ attendee: result.attendee });
    } catch (error) {
      console.error("check in event attendee failed", error);
      res.status(500).json({ error: "Could not check in event attendee" });
    }
  }

  async function undoCheckInEventAttendee(req: Request, res: Response) {
    const { eventId, attendeeId } = req.params;
    if (typeof eventId !== "string" || !isUuid(eventId)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }
    if (typeof attendeeId !== "string" || !isUuid(attendeeId)) {
      res.status(400).json({ error: "Attendee ID must be a valid UUID" });
      return;
    }

    try {
      const result = await undoCheckInAttendee(
        db,
        getHost(res).id,
        eventId,
        attendeeId,
      );
      if (result.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (result.kind === "attendee_not_found") {
        res.status(404).json({ error: "Attendee not found" });
        return;
      }
      if (result.kind === "already_not_checked_in") {
        res.status(409).json({ error: "Attendee is not checked in" });
        return;
      }

      res.status(200).json({
        message: "Attendee check-in undone successfully",
        attendee: result.attendee,
      });
    } catch (error) {
      console.error("undo attendee check-in failed", error);
      res.status(500).json({ error: "Could not undo attendee check-in" });
    }
  }

  return {
    getEventAttendees,
    searchAttendeeNames,
    addEventAttendee,
    editEventAttendee,
    checkInEventAttendee,
    undoCheckInEventAttendee,
  };
}
