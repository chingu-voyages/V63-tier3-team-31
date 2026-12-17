import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Db } from "../db/types.js";
import {
  analyticsReports,
  type AnalyticsReportContent,
  type AnalyticsReportMetrics,
} from "../db/schema/analyticsReports.js";
import { attendees } from "../db/schema/attendees.js";
import { events } from "../db/schema/events.js";
import { formatTicketRevenue } from "../helper/money.js";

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
      ticketPrice: events.ticketPrice,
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
      ticketPrice: event.ticketPrice,
    },
    registeredAttendees,
    expectedAttendees: event.expectedAttendees,
    checkedInAttendees,
    ticketRevenue: formatTicketRevenue(
      event.ticketPrice,
      registeredAttendees,
    ),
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

export type SaveAnalyticsReportResult =
  | { kind: "event_not_found" }
  | { kind: "saved"; report: typeof analyticsReports.$inferSelect };

export async function saveEventAnalyticsReport(
  db: Db,
  userId: string,
  eventId: string,
  content: AnalyticsReportContent,
  now = new Date(),
): Promise<SaveAnalyticsReportResult> {
  const metrics = await loadEventAnalyticsMetrics(db, userId, eventId, now);
  if (!metrics) return { kind: "event_not_found" };

  const [report] = await db
    .insert(analyticsReports)
    .values({
      userId,
      eventId,
      generatedAt: now,
      metrics: metrics as AnalyticsReportMetrics,
      summary: content.summary,
      insights: content.insights,
      recommendations: content.recommendations,
    })
    .onConflictDoUpdate({
      target: analyticsReports.eventId,
      set: {
        userId,
        generatedAt: now,
        metrics: metrics as AnalyticsReportMetrics,
        summary: content.summary,
        insights: content.insights,
        recommendations: content.recommendations,
      },
    })
    .returning();

  return { kind: "saved", report };
}

export async function loadEventAnalyticsReport(
  db: Db,
  userId: string,
  eventId: string,
) {
  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.userId, userId)))
    .limit(1);

  if (!event) return null;

  const [report] = await db
    .select()
    .from(analyticsReports)
    .where(
      and(
        eq(analyticsReports.eventId, eventId),
        eq(analyticsReports.userId, userId),
      ),
    )
    .limit(1);

  return report ?? undefined;
}
