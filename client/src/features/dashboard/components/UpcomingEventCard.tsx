import { Link } from "react-router";
import type { DashboardEvent } from "../types";
import EventImage from "./EventImage";

interface UpcomingEventCardProps {
  event: DashboardEvent;
}

export default function UpcomingEventCard({ event }: UpcomingEventCardProps) {
  return (
    <Link
      to={`/events/${encodeURIComponent(event.id)}`}
      aria-label={`View event: ${event.title}`}
      className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow group-hover:shadow-md">
        <div className="relative h-44 w-full bg-muted">
          <EventImage
            src={event.imageUrl}
            alt={event.title}
            className="h-full w-full"
          />

          <span className="caption-text absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-primary-foreground">
            Upcoming
          </span>
        </div>

        <div className="space-y-2 p-4">
          <h3
            className="truncate text-[20px] font-bold"
            title={event.title}
          >
            {event.title}
          </h3>
          <p className="body-regular text-muted-foreground">
            {event.dateTimeLabel}
          </p>
          <p className="body-regular text-muted-foreground">{event.venue}</p>
        </div>
      </article>
    </Link>
  );
}