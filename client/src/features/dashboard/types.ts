export type DashboardStatus = "loading" | "success" | "error";

export interface DashboardSummary {
  totalEvents: number;
  ongoing: number;
  upcoming: number;
  completed: number;
}

export interface DashboardEvent {
  id: string;
  title: string;
  dateTimeLabel: string;
  venue: string;
  status: "ongoing" | "upcoming" | "completed" | "cancelled";
  imageUrl?: string;
}

export interface ActivityItem {
  id: string;
  type:
    | "checked_in"
    | "attendee_added"
    | "status_changed"
    | "event_created";
  text: string;
  timeLabel: string;
}

export interface DashboardData {
  summary: DashboardSummary;
  happeningNow: DashboardEvent | null;
  upcomingEvents: DashboardEvent[];
  recentActivity: ActivityItem[];
}