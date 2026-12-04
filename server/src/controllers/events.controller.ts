import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { calculateEventStatus } from "../utils/eventStatus.js";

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

  return { getEventDetails, getEventAttendees };
}
