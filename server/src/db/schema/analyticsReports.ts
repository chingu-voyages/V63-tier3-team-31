import {
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
} from "drizzle-orm/pg-core";

import { events } from "./events.js";
import { users } from "./users.js";

export interface AnalyticsReportMetrics {
  event: {
    id: string;
    name: string;
    startAt: string;
    endAt: string;
    currency: string;
    ticketPrice?: string;
  };
  registeredAttendees: number;
  expectedAttendees: number;
  checkedInAttendees: number;
  ticketRevenue?: string | null;
  attendanceRate: number | null;
  noShowRate: number | null;
  noShowRateFinalized: boolean;
  averageCheckInTime: string | null;
  promotionalSourceBreakdown: Array<{
    source: string;
    attendeeCount: number;
    percentage: number | null;
  }>;
}

export interface AnalyticsReportContent {
  summary: string;
  insights: string[];
  recommendations: string[];
}

export const analyticsReports = pgTable(
  "analytics_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    metrics: jsonb("metrics").$type<AnalyticsReportMetrics>().notNull(),
    summary: text("summary").notNull(),
    insights: jsonb("insights").$type<string[]>().notNull(),
    recommendations: jsonb("recommendations").$type<string[]>().notNull(),
  },
  (table) => [
    uniqueIndex("analytics_reports_event_id_idx").on(table.eventId),
    index("analytics_reports_user_id_idx").on(table.userId),
  ],
);
