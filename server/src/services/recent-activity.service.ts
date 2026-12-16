import { count, desc, eq } from "drizzle-orm";
import type { Db } from "../db/types.js";
import { activityLogs } from "../db/schema/activityLogs.js";

export async function getRecentActivitiesForUser(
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

export async function countRecentActivitiesForUser(db: Db, userId: string) {
  const [result] = await db
    .select({ totalItems: count() })
    .from(activityLogs)
    .where(eq(activityLogs.userId, userId));

  return result.totalItems;
}
