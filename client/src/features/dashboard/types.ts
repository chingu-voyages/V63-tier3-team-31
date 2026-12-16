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
    | "event_created"
    | "event_removed";
  text: string;
  timeLabel: string;
}

export interface DashboardData {
  summary: DashboardSummary;
  happeningNow: DashboardEvent | null;
  upcomingEvents: DashboardEvent[];
  recentActivity: ActivityItem[];
}

export type ActivityActionType =
  | "event_created"
  | "event_status_changed"
  | "attendee_added"
  | "attendee_checked_in"
  | "check_in_reversed"
  | "event_removed";

export interface EventSummaryResponse {
  totalEvents: number;
  ongoingEvents: number;
  upcomingEvents: number;
  completedEvents: number;
}

export interface EventResponse {
  id: string;
  userId: string;
  name: string;
  description: string;
  venue: string | null;
  eventType: "physical" | "virtual";
  startAt: string;
  endAt: string;
  expectedAttendance: number;
  ticketPrice: string;
  currency: string;
  registrationLink: string | null;
  imageUrl: string | null;
  /** Set only by the Host cancelling the Event. */
  isCancelled: boolean;
  /** Derived by the server: "cancelled" if cancelled, otherwise from startAt/endAt. */
  status: DashboardEvent["status"];
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface EventsResponse {
  events: EventResponse[];
  pagination: PaginationMeta;
}

export interface RecentActivityResponseItem {
  id: string;
  userId: string;
  eventId: string | null;
  attendeeId: string | null;
  actionType: ActivityActionType;
  createdAt: string;
  message: string;
}

export interface RecentActivitiesResponse {
  activities: RecentActivityResponseItem[];
  pagination: PaginationMeta;
}