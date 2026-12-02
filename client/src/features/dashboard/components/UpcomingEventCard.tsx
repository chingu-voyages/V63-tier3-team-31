import type { DashboardEvent } from "../types";

interface UpcomingEventCardProps {
  event: DashboardEvent;
}

export default function UpcomingEventCard({ event }: UpcomingEventCardProps) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="relative h-44 w-full bg-muted">
        {event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.title}
            className="h-full w-full object-cover"
          />
        ) : null}

        <span className="caption-text absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-primary-foreground">
          Upcoming
        </span>
      </div>

      <div className="space-y-2 p-4">
        <h3 className="text-[20px] font-bold">{event.title}</h3>
        <p className="body-regular text-muted-foreground">{event.dateTimeLabel}</p>
        <p className="body-regular text-muted-foreground">{event.venue}</p>
      </div>
    </article>
  );
}