import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { withEventStatus } from "../utils/eventStatus.js";
import { getHost } from "../middlewares/requireAuth.js";
import {
  cancelEvent,
  checkInAttendee,
  createAttendee,
  createEvent,
  deleteEvent,
  editAttendee,
  loadEventAttendees,
  loadEventDetails,
  searchEventAttendeeNames,
  undoCheckInAttendee,
  updateEvent,
} from "../services/event.service.js";
import {
  loadEventAnalyticsMetrics,
  loadEventAnalyticsReport,
  saveEventAnalyticsReport,
} from "../services/eventAnalytics.service.js";
import { validateAnalyticsReport } from "../validators/analyticsReport.validator.js";
import {
  DUPLICATE_ATTENDEE,
  validateCreateAttendee,
} from "../validators/createAttendee.validator.js";
import { validateEditAttendee } from "../validators/editAttendee.validator.js";
import { validateCreateEvent } from "../validators/createEvent.validator.js";
import { validateUpdateEvent } from "../validators/createEvent.validator.js";
import { generateEventAnalytics } from "../services/eventAiAnalytics.service.js";

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function parsePositiveInteger(value: unknown, defaultValue: number) {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function formatRevenue(ticketPrice: string, attendeeCount: number) {
  const [whole, fraction = ""] = ticketPrice.split(".");
  const ticketPriceInCents =
    BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  const totalInCents = ticketPriceInCents * BigInt(attendeeCount);
  const wholeAmount = totalInCents / 100n;
  const fractionalAmount = (totalInCents % 100n).toString().padStart(2, "0");

  return `${wholeAmount}.${fractionalAmount}`;
}

export function createEventsController(db: Db) {
  async function generateEventAnalyticsReport(req: Request, res: Response) {
    const { eventId } = req.params;
    if (typeof eventId !== "string" || !isUuid(eventId)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }

    try {
      const result = await generateEventAnalytics(
        db,
        getHost(res).id,
        eventId,
      );

      if (result.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (result.kind === "provider_not_configured") {
        res.status(503).json({ error: "AI analytics is not configured" });
        return;
      }
      if (result.kind === "provider_error") {
        console.error("event analytics provider request failed", {
          provider: process.env.AI_PROVIDER ?? "openai",
          status: result.status ?? null,
          detail: result.detail ?? null,
        });
        const status =
          result.status === 504
            ? 504
            : result.status === 503
              ? 503
              : result.status === 429
                ? 429
                : 502;
        res.status(status).json({
          error: "Could not connect to the AI analytics provider",
        });
        return;
      }
      if (result.kind === "invalid_provider_response") {
        res.status(502).json({ error: "AI provider returned invalid analytics" });
        return;
      }

      res.status(200).json({ report: result.report });
    } catch (error) {
      console.error("generate event analytics report failed", error);
      res.status(500).json({ error: "Could not generate event analytics report" });
    }
  }

  async function saveEventAnalytics(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const result = validateAnalyticsReport(req.body);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const saved = await saveEventAnalyticsReport(
        db,
        getHost(res).id,
        eventId,
        result.value,
      );
      if (saved.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.status(200).json({ report: saved.report });
    } catch (error) {
      console.error("save event analytics report failed", error);
      res.status(500).json({ error: "Could not save event analytics report" });
    }
  }

  async function getEventAnalytics(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const report = await loadEventAnalyticsReport(
        db,
        getHost(res).id,
        eventId,
      );
      if (report === null) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (report === undefined) {
        res.status(404).json({ error: "Analytics report not found" });
        return;
      }

      res.status(200).json({ report });
    } catch (error) {
      console.error("get event analytics report failed", error);
      res.status(500).json({ error: "Could not load event analytics report" });
    }
  }

  async function getEventAnalyticsMetrics(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const metrics = await loadEventAnalyticsMetrics(
        db,
        getHost(res).id,
        eventId,
      );
      if (!metrics) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.status(200).json(metrics);
    } catch (error) {
      console.error("get event analytics metrics failed", error);
      res.status(500).json({ error: "Could not load event analytics metrics" });
    }
  }

  async function getEventDetails(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const eventDetails = await loadEventDetails(db, getHost(res).id, eventId);
      if (!eventDetails) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      const { event, attendeeCounts } = eventDetails;

      res.status(200).json({
        ...withEventStatus(event),
        registeredAttendeeCount: attendeeCounts.registeredAttendeeCount,
        confirmedCheckInCount: attendeeCounts.confirmedCheckInCount,
        ticketRevenue: formatRevenue(
          event.ticketPrice,
          attendeeCounts.registeredAttendeeCount,
        ),
      });
    } catch (error) {
      console.error("get event details failed", error);
      res.status(500).json({ error: "Could not load event details" });
    }
  }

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
        res.status(400).json({
          error: "Attendee ID must be a valid UUID",
        });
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

  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
      res.status(201).json({ event: withEventStatus(event) });
    } catch (error) {
      console.error("create event failed", error);
      res.status(500).json({ error: "Could not create the event" });
    }
  }

  /**
   * PUT /api/events/:id: Fully updates one of the signed-in Host's Events.
   */
  async function update(req: Request, res: Response) {
    const id = String(req.params.id);
    if (!isUuid(id)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }

    const result = validateUpdateEvent(req.body);
    if (!result.ok) {
      res.status(400).json({
        error: "Please check the highlighted fields",
        fields: result.errors,
      });
      return;
    }

    try {
      const event = await updateEvent(db, getHost(res).id, id, result.value);
      if (!event) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      res.status(200).json({ event: withEventStatus(event) });
    } catch (error) {
      console.error("update event failed", error);
      res.status(500).json({ error: "Could not update the event" });
    }
  }

  /**
   * PATCH /api/events/:id/cancel: Cancels one of the signed-in Host's Events.
   * 200 with `{ event }` (also when it was already cancelled), 404 when the Host has
   * no such Event, 409 when the Event has already ended.
   */
  async function cancel(req: Request, res: Response) {
    const id = String(req.params.id);
    if (!isUuid(id)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }

    try {
      const result = await cancelEvent(db, getHost(res).id, id);
      if (result.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (result.kind === "already_completed") {
        res.status(409).json({ error: "A completed event cannot be cancelled" });
        return;
      }
      res.status(200).json({ event: withEventStatus(result.event) });
    } catch (error) {
      console.error("cancel event failed", error);
      res.status(500).json({ error: "Could not cancel the event" });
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

  return {
    generateEventAnalyticsReport,
    saveEventAnalytics,
    getEventAnalytics,
    getEventAnalyticsMetrics,
    getEventDetails,
    getEventAttendees,
    searchAttendeeNames,
    addEventAttendee,
    editEventAttendee,
    checkInEventAttendee,
    undoCheckInEventAttendee,
    create,
    update,
    cancel,
    remove,
  };
}