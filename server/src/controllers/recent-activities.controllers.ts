import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { createSessionCookie, type AuthOptions } from "../helper/sessionCookie.js";
import { parsePositiveInteger } from "../helper/requestValidation.js";
import {
  countRecentActivitiesForUser,
  getRecentActivitiesForUser,
} from "../services/recent-activity.service.js";
import { validateSession } from "../services/session.service.js";

export function createRecentActivitiesController(db: Db, options: AuthOptions) {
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

      const totalItems = await countRecentActivitiesForUser(
        db,
        session.user.id,
      );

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
          totalItems,
          totalPages: Math.ceil(totalItems / limit),
        },
      });
    } catch (error) {
      console.error("get recent activities failed", error);
      res.status(500).json({ error: "Could not load recent activities" });
    }
  }

  return { getRecentActivities };
}
