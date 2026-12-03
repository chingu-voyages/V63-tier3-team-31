import { Clock3, MapPin } from "lucide-react";
import { Link } from "react-router";

import type { DashboardEvent } from "@/features/dashboard/types";

const statusLabels: Record<DashboardEvent["status"], string> = {
  ongoing: "Ongoing",
  upcoming: "Upcoming",
  completed: "Completed",
  cancelled: "Cancelled",
};

const statusStyles: Record<DashboardEvent["status"], string> = {
  ongoing:
    "border-status-ongoing-border bg-status-ongoing-bg text-status-ongoing-text",
  upcoming:
    "border-status-upcoming-border bg-status-upcoming-bg text-status-upcoming-text",
  completed:
    "border-status-completed-border bg-status-completed-bg text-status-completed-text",
  cancelled:
    "border-status-cancelled-border bg-status-cancelled-bg text-status-cancelled-text",
};

interface EventCardProps {
  event: DashboardEvent;
}

export default function EventCard({ event }: EventCardProps) {
  return (
    <Link
      to={`/events/${event.id}`}
      className="group flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <h3
          className="min-w-0 truncate text-[20px] font-bold"
          title={event.title}
        >
          {event.title}
        </h3>

        <span
          className={`caption-text shrink-0 rounded-full border px-3 py-1 ${statusStyles[event.status]}`}
        >
          {statusLabels[event.status]}
        </span>
      </div>

      <div className="space-y-3 text-muted-foreground">
        <div className="flex items-start gap-2">
          <Clock3 className="mt-0.5 size-4 shrink-0" />
          <span className="body-regular">{event.dateTimeLabel}</span>
        </div>

        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <span className="body-regular break-words">{event.venue}</span>
        </div>
      </div>
    </Link>
  );
}
