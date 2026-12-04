import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { calculateEventStatus } from "../utils/eventStatus.js";
import { getHost } from "../middlewares/requireAuth.js";
import { createEvent, deleteEvent } from "../services/event.service.js";
import { validateCreateEvent } from "../validators/createEvent.validator.js";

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
  async function getEventDetails(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const [event] = await db
        .select()
        .from(events)
        .where(
          and(eq(events.id, eventId), eq(events.userId, res.locals.userId)),
        )
        .limit(1);

      if (!event) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      const [attendeeCounts] = await db
        .select({
          registeredAttendeeCount: count(),
          confirmedCheckInCount: sql<number>`
            count(*) filter (where ${attendees.checkedIn} = true)
          `.mapWith(Number),
        })
        .from(attendees)
        .where(eq(attendees.eventId, eventId));

      res.status(200).json({
        ...event,
        status: calculateEventStatus(event),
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

      const [event] = await db
        .select({ id: events.id })
        .from(events)
        .where(
          and(eq(events.id, eventId), eq(events.userId, res.locals.userId)),
        )
        .limit(1);

      if (!event) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      const where = eq(attendees.eventId, eventId);
      const [countResult] = await db
        .select({ totalItems: count() })
        .from(attendees)
        .where(where);

      const attendeeList = await db
        .select()
        .from(attendees)
        .where(where)
        .orderBy(asc(attendees.registeredAt), asc(attendees.id))
        .limit(limit)
        .offset(offset);

      res.status(200).json({
        attendees: attendeeList,
        pagination: {
          page,
          limit,
          totalItems: countResult.totalItems,
          totalPages: Math.ceil(countResult.totalItems / limit),
        },
      });
    } catch (error) {
      console.error("get event attendees failed", error);
      res.status(500).json({ error: "Could not load event attendees" });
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

  return { getEventDetails, getEventAttendees, create, remove };
}