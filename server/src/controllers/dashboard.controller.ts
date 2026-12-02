import { count, eq, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { events } from "../db/schema/events.js";
import { validateSession } from "../services/session.service.js";
import {
  createSessionCookie,
  type AuthOptions,
} from "../helper/sessionCookie.js";

export function createDashboardController(db: Db, options: AuthOptions) {
  const cookie = createSessionCookie(options);

  /** GET /api/dashboard: Returns the current user's event counts by status. */
  async function getDashboard(req: Request, res: Response) {
    try {
      const token = cookie.read(req);
      const session = token ? await validateSession(db, token) : null;

      if (!token || !session) {
        res.status(401).json({ error: "Not signed in" });
        return;
      }

      if (session.renewed) cookie.set(res, token);

      const [dashboard] = await db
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
        .where(eq(events.userId, session.user.id));

      res.status(200).json(dashboard);
    } catch (error) {
      console.error("get dashboard failed", error);
      res.status(500).json({ error: "Could not load dashboard" });
    }
  }

  return { getDashboard };
}
