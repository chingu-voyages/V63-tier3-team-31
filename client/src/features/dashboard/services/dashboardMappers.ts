import type {
  ActivityActionType,
  ActivityItem,
  DashboardEvent,
  DashboardSummary,
  EventResponse,
  EventSummaryResponse,
  RecentActivityResponseItem,
} from "../types";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const relativeTimeFormatter = new Intl.RelativeTimeFormat("en-US", {
  numeric: "auto",
});

function isValidDate(date: Date) {
  return !Number.isNaN(date.getTime());
}

export function formatEventDateRange(startAt: string, endAt: string) {
  const start = new Date(startAt);
  const end = new Date(endAt);

  if (!isValidDate(start) || !isValidDate(end)) {
    return "Date TBD";
  }

  const startTime = timeFormatter.format(start);
  const endTime = timeFormatter.format(end);

  if (start.toDateString() === end.toDateString()) {
    return `${dateFormatter.format(start)}, ${startTime} to ${endTime}`;
  }

  return `${dateFormatter.format(start)}, ${startTime} to ${dateFormatter.format(end)}, ${endTime}`;
}

export function formatRelativeTime(createdAt: string) {
  const date = new Date(createdAt);

  if (!isValidDate(date)) {
    return "";
  }

  const diffInSeconds = (date.getTime() - Date.now()) / 1000;
  const absoluteSeconds = Math.abs(diffInSeconds);

  if (absoluteSeconds < 45) {
    return "Just now";
  }

  if (absoluteSeconds < 60 * 60) {
    return relativeTimeFormatter.format(Math.round(diffInSeconds / 60), "minute");
  }

  if (absoluteSeconds < 24 * 60 * 60) {
    return relativeTimeFormatter.format(
      Math.round(diffInSeconds / (60 * 60)),
      "hour",
    );
  }

  if (absoluteSeconds < 7 * 24 * 60 * 60) {
    return relativeTimeFormatter.format(
      Math.round(diffInSeconds / (24 * 60 * 60)),
      "day",
    );
  }

  if (date.getFullYear() !== new Date().getFullYear()) {
    return shortDateFormatter.format(date);
  }

  return dateFormatter.format(date);
}

export function mapActivityType(actionType: ActivityActionType): ActivityItem["type"] {
  switch (actionType) {
    case "attendee_checked_in":
      return "checked_in";
    case "attendee_added":
      return "attendee_added";
    case "event_status_changed":
    case "check_in_reversed":
      return "status_changed";
    case "event_created":
      return "event_created";
    case "event_removed":
      return "event_removed";
    default:
      return "status_changed";
  }
}

export function mapSummary(
  summaryResponse: EventSummaryResponse,
): DashboardSummary {
  return {
    totalEvents: summaryResponse.totalEvents,
    ongoing: summaryResponse.ongoingEvents,
    upcoming: summaryResponse.upcomingEvents,
    completed: summaryResponse.completedEvents,
  };
}

export function mapEvent(event: EventResponse): DashboardEvent {
  return {
    id: event.id,
    title: event.name,
    dateTimeLabel: formatEventDateRange(event.startAt, event.endAt),
    venue: event.venue?.trim() || "Venue TBD",
    status: event.status,
    imageUrl: event.imageUrl ?? undefined,
  };
}

export function mapEventList(events: EventResponse[]): DashboardEvent[] {
  return events.map((event) => mapEvent(event));
}

export function mapActivity(
  activity: RecentActivityResponseItem,
): ActivityItem {
  return {
    id: activity.id,
    type: mapActivityType(activity.actionType),
    text: activity.message,
    timeLabel: formatRelativeTime(activity.createdAt),
  };
}

export function mapActivityList(
  activities: RecentActivityResponseItem[],
): ActivityItem[] {
  return activities.slice(0, 5).map((activity) => mapActivity(activity));
}
