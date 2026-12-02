import { count, eq, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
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

      const dashboard = await getEventSummary(db, session.user.id);

      res.status(200).json(dashboard);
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

  return { getDashboard, getEventsSummary };
}
