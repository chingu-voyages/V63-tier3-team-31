import { useState } from "react";
import {
  CalendarDays,
  CalendarX2,
  Clock3,
  MapPin,
  Pencil,
  Tag,
  Trash2,
} from "lucide-react";
import EventImage from "@/features/dashboard/components/EventImage";
import type { EventDetailsResponse } from "../types";
import EventTitle from "./EventTitle";

const statusStyles = {
  ongoing: "bg-status-ongoing-bg text-status-ongoing-text",
  upcoming: "bg-status-upcoming-bg text-status-upcoming-text",
  completed: "bg-status-completed-bg text-status-completed-text",
  cancelled: "bg-status-cancelled-bg text-status-cancelled-text",
} as const;

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function formatEventTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

interface EventOverviewCardProps {
  event: EventDetailsResponse;
  onEdit?: () => void;
  /** Shown only while the Event can still be cancelled (upcoming or ongoing). */
  onCancel?: () => void;
  onDelete: () => void;
}

export default function EventOverviewCard({
  event,
  onEdit,
  onCancel,
  onDelete,
}: EventOverviewCardProps) {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const statusLabel = event.status[0].toUpperCase() + event.status.slice(1);
  const descriptionIsLong = event.description.trim().length > 180;
  const eventDate = formatEventDate(event.startAt);
  const endDate = formatEventDate(event.endAt);
  const location =
    event.eventType === "virtual"
      ? event.venue?.trim() || "Online event"
      : event.venue?.trim() || "Venue TBD";

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:flex">
      <EventImage
        src={event.imageUrl ?? undefined}
        alt={`${event.name} event`}
        className="h-44 w-full sm:h-60 lg:h-auto lg:min-h-85 lg:w-[35%] lg:shrink-0"
      />

      <div className="min-w-0 flex-1 space-y-4 p-4 sm:space-y-5 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[event.status]}`}
          >
            <span aria-hidden="true" className="mr-1.5">
              ●
            </span>
            {statusLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Pencil className="size-4" />
                Edit event
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <CalendarX2 className="size-4" />
                Cancel event
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-destructive/30 bg-card px-3 text-sm font-medium text-destructive transition hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-destructive/30"
            >
              <Trash2 className="size-4" />
              Delete event
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <h2
            aria-label={event.name}
            className="min-w-0 text-xl font-bold leading-tight text-foreground sm:text-2xl"
          >
            <EventTitle name={event.name} />
          </h2>
          {event.description.trim() && (
            <div className="mt-2">
              <p
                className={`text-sm leading-relaxed text-muted-foreground sm:text-base ${
                  descriptionIsLong && !isDescriptionExpanded
                    ? "line-clamp-2"
                    : `whitespace-pre-wrap ${
                        descriptionIsLong
                          ? "lg:max-h-24 lg:overflow-y-auto lg:pr-2"
                          : ""
                      }`
                }`}
                tabIndex={
                  descriptionIsLong && isDescriptionExpanded ? 0 : undefined
                }
              >
                {event.description}
              </p>
              {descriptionIsLong && (
                <button
                  type="button"
                  onClick={() =>
                    setIsDescriptionExpanded((isExpanded) => !isExpanded)
                  }
                  className="mt-1 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {isDescriptionExpanded ? "Read less" : "Read more"}
                </button>
              )}
            </div>
          )}
        </div>

        <dl className="grid gap-x-6 gap-y-4 border-t border-border pt-4 sm:grid-cols-2 sm:gap-y-5 sm:pt-5">
          <div className="flex items-start gap-3">
            <Tag className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-xs text-muted-foreground">Event type</dt>
              <dd className="mt-0.5 text-sm font-medium capitalize text-foreground">
                {event.eventType}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-xs text-muted-foreground">Date</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground">
                {eventDate === endDate
                  ? eventDate
                  : `${eventDate} – ${endDate}`}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-xs text-muted-foreground">Time</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground">
                {formatEventTime(event.startAt)}–{formatEventTime(event.endAt)}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-xs text-muted-foreground">Location</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground">
                {location}
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </article>
  );
}
