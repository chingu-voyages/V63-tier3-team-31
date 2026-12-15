import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Db } from "../db/types.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";

const RATE_DECIMAL_PLACES = 2;

function percentage(numerator: number, denominator: number) {
  if (denominator === 0) return null;
  const scale = 10 ** RATE_DECIMAL_PLACES;
  return Math.round((numerator / denominator) * 100 * scale) / scale;
}

export async function loadEventAnalyticsMetrics(
  db: Db,
  userId: string,
  eventId: string,
  now = new Date(),
) {
  const [event] = await db
    .select({
      id: events.id,
      name: events.name,
      startAt: events.startAt,
      endAt: events.endAt,
      expectedAttendees: events.expectedAttendance,
      currency: events.currency,
      isCancelled: events.isCancelled,
    })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.userId, userId)))
    .limit(1);

  if (!event) return null;

  const [attendeeMetrics] = await db
    .select({
      registeredAttendees: count(),
      checkedInAttendees: sql<number>`
        count(*) filter (where ${attendees.checkedIn} = true)
      `.mapWith(Number),
      averageCheckInEpoch: sql<string | null>`
        (
          avg(extract(epoch from ${attendees.checkedInAt}))
          filter (where ${attendees.checkedIn} = true)
        )::text
      `,
    })
    .from(attendees)
    .where(eq(attendees.eventId, eventId));

  const sourceCounts = await db
    .select({
      source: attendees.promotionalSource,
      attendeeCount: count(),
    })
    .from(attendees)
    .where(eq(attendees.eventId, eventId))
    .groupBy(attendees.promotionalSource)
    .orderBy(asc(attendees.promotionalSource));

  const registeredAttendees = attendeeMetrics.registeredAttendees;
  const checkedInAttendees = attendeeMetrics.checkedInAttendees;
  const noShowRateFinalized = !event.isCancelled && event.endAt <= now;
  const averageCheckInEpoch = attendeeMetrics.averageCheckInEpoch;
  const averageCheckInTime =
    averageCheckInEpoch === null
      ? null
      : new Date(Number(averageCheckInEpoch) * 1000).toISOString();

  return {
    event: {
      id: event.id,
      name: event.name,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      currency: event.currency,
    },
    registeredAttendees,
    expectedAttendees: event.expectedAttendees,
    checkedInAttendees,
    attendanceRate: percentage(checkedInAttendees, registeredAttendees),
    noShowRate: noShowRateFinalized
      ? percentage(registeredAttendees - checkedInAttendees, registeredAttendees)
      : null,
    noShowRateFinalized,
    averageCheckInTime,
    promotionalSourceBreakdown: sourceCounts.map(({ source, attendeeCount }) => ({
      source: source ?? "Not Provided",
      attendeeCount,
      percentage: percentage(attendeeCount, registeredAttendees),
    })),
  };
}
