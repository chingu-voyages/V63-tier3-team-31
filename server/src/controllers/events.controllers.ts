import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { createSessionCookie, type AuthOptions } from "../helper/sessionCookie.js";
import { isUuid, parsePositiveInteger } from "../helper/requestValidation.js";
import { getHost } from "../middlewares/requireAuth.js";
import { validateSession } from "../services/session.service.js";
import {
  cancelEvent,
  createEvent,
  deleteEvent,
  getEventSummary,
  getEventsForUser,
  loadEventDetails,
  updateEvent,
} from "../services/event.service.js";
import { validateCreateEvent, validateUpdateEvent } from "../validators/createEvent.validator.js";
import { withEventStatus } from "../utils/eventStatus.js";

function formatRevenue(ticketPrice: string, attendeeCount: number) {
  const [whole, fraction = ""] = ticketPrice.split(".");
  const ticketPriceInCents =
    BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  const totalInCents = ticketPriceInCents * BigInt(attendeeCount);
  const wholeAmount = totalInCents / 100n;
  const fractionalAmount = (totalInCents % 100n).toString().padStart(2, "0");

  return `${wholeAmount}.${fractionalAmount}`;
}

export function createEventsController(db: Db, options: AuthOptions) {
  const cookie = createSessionCookie(options);

  async function getSession(req: Request, res: Response) {
    const token = cookie.read(req);
    const session = token ? await validateSession(db, token) : null;

    if (!token || !session) {
      res.status(401).json({ error: "Not signed in" });
      return null;
    }

    if (session.renewed) cookie.set(res, token);

    return session;
  }

  /** GET /api/events/summary: Returns the current user's counts by effective status. */
  async function getEventsSummary(req: Request, res: Response) {
    try {
      const session = await getSession(req, res);
      if (!session) return;

      const summary = await getEventSummary(db, session.user.id, new Date());
      res.status(200).json(summary);
    } catch (error) {
      console.error("get events summary failed", error);
      res.status(500).json({ error: "Could not load events summary" });
    }
  }

  /** GET /api/events: Returns the current user's events with pagination. */
  async function getEvents(req: Request, res: Response) {
    try {
      const session = await getSession(req, res);
      if (!session) return;

      const requestedStatus = req.query.status;
      if (
        requestedStatus !== undefined &&
        requestedStatus !== "ongoing" &&
        requestedStatus !== "upcoming"
      ) {
        res.status(400).json({ error: "Status must be ongoing or upcoming" });
        return;
      }

      const requestedSearch = req.query.search;
      if (requestedSearch !== undefined && typeof requestedSearch !== "string") {
        res.status(400).json({ error: "Search must be a string" });
        return;
      }
      const search = requestedSearch?.trim();

      const page = parsePositiveInteger(req.query.page, 1);
      const limit = parsePositiveInteger(req.query.limit, 10);
      if (page === null || limit === null) {
        res.status(400).json({ error: "Page and limit must be positive integers" });
        return;
      }

      const offset = (page - 1) * limit;
      if (!Number.isSafeInteger(offset)) {
        res.status(400).json({ error: "Page and limit are too large" });
        return;
      }

      const eventList = await getEventsForUser(db, session.user.id, {
        page,
        limit,
        status: requestedStatus,
        search,
      });

      res.status(200).json(eventList);
    } catch (error) {
      console.error("get events failed", error);
      res.status(500).json({ error: "Could not load events" });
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

  async function remove(req: Request, res: Response) {
    const id = String(req.params.id);
    if (!isUuid(id)) {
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
    getEventsSummary,
    getEvents,
    getEventDetails,
    create,
    update,
    cancel,
    remove,
  };
}
