import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { activityLogs } from "../db/schema/activityLogs.js";
import { events } from "../db/schema/events.js";
import { validateSession } from "../services/session.service.js";
import {
  createSessionCookie,
  type AuthOptions,
} from "../helper/sessionCookie.js";

export async function getEventSummary(db: Db, userId: string) {
  const [summary] = await db
    .select({
      totalEvents: count(),
      ongoingEvents:
        sql<number>`count(*) filter (where ${events.status} = 'ongoing')`.mapWith(
          Number,
        ),
      upcomingEvents:
        sql<number>`count(*) filter (where ${events.status} = 'upcoming')`.mapWith(
          Number,
        ),
      completedEvents:
        sql<number>`count(*) filter (where ${events.status} = 'completed')`.mapWith(
          Number,
        ),
    })
    .from(events)
    .where(eq(events.userId, userId));

  return summary;
}

async function getUpcomingEventsForUser(db: Db, userId: string, limit: number) {
  return db
    .select()
    .from(events)
    .where(and(eq(events.userId, userId), eq(events.status, "upcoming")))
    .orderBy(asc(events.startAt), asc(events.id))
    .limit(limit);
}

async function getRecentActivitiesForUser(
  db: Db,
  userId: string,
  limit: number,
  offset = 0,
) {
  return db
    .select()
    .from(activityLogs)
    .where(eq(activityLogs.userId, userId))
    .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
    .limit(limit)
    .offset(offset);
}

function parsePositiveInteger(value: unknown, defaultValue: number) {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function createDashboardController(db: Db, options: AuthOptions) {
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

  /** GET /api/dashboard: Returns the current user's event counts by status. */
  async function getDashboard(req: Request, res: Response) {
    try {
      const session = await getSession(req, res);
      if (!session) return;

      const summary = await getEventSummary(db, session.user.id);
      const upcomingEventsList = await getUpcomingEventsForUser(
        db,
        session.user.id,
        2,
      );
      const recentActivities = await getRecentActivitiesForUser(
        db,
        session.user.id,
        5,
      );

      res.status(200).json({
        ...summary,
        upcomingEventsList,
        recentActivities,
      });
    } catch (error) {
      console.error("get dashboard failed", error);
      res.status(500).json({ error: "Could not load dashboard" });
    }
  }

  /** GET /api/events/summary: Returns the current user's event counts by status. */
  async function getEventsSummary(req: Request, res: Response) {
    try {
      const session = await getSession(req, res);
      if (!session) return;

      const summary = await getEventSummary(db, session.user.id);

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

      const where = requestedStatus
        ? and(
            eq(events.userId, session.user.id),
            eq(events.status, requestedStatus),
          )
        : eq(events.userId, session.user.id);

      const [countResult] = await db
        .select({ totalItems: count() })
        .from(events)
        .where(where);

      const eventList = await db
        .select()
        .from(events)
        .where(where)
        .orderBy(asc(events.startAt), asc(events.id))
        .limit(limit)
        .offset(offset);

      res.status(200).json({
        events: eventList,
        pagination: {
          page,
          limit,
          totalItems: countResult.totalItems,
          totalPages: Math.ceil(countResult.totalItems / limit),
        },
      });
    } catch (error) {
      console.error("get events failed", error);
      res.status(500).json({ error: "Could not load events" });
    }
  }

  /** GET /api/recent-activities: Returns the current user's activity log. */
  async function getRecentActivities(req: Request, res: Response) {
    try {
      const session = await getSession(req, res);
      if (!session) return;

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

      const where = eq(activityLogs.userId, session.user.id);
      const [countResult] = await db
        .select({ totalItems: count() })
        .from(activityLogs)
        .where(where);

      const activities = await getRecentActivitiesForUser(
        db,
        session.user.id,
        limit,
        offset,
      );

      res.status(200).json({
        activities,
        pagination: {
          page,
          limit,
          totalItems: countResult.totalItems,
          totalPages: Math.ceil(countResult.totalItems / limit),
        },
      });
    } catch (error) {
      console.error("get recent activities failed", error);
      res.status(500).json({ error: "Could not load recent activities" });
    }
  }

  return { getDashboard, getEventsSummary, getEvents, getRecentActivities };
}
