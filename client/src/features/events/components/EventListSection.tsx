import { CalendarDays, SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";
import DashboardErrorState from "@/features/dashboard/components/DashboardErrorState";
import type { DashboardEvent } from "@/features/dashboard/types";
import EventCard from "./EventCard";
import EventsListSkeleton from "./skeleton/EventsListSkeleton";

interface EventListSectionProps {
  events: DashboardEvent[];
  isPending: boolean;
  isError: boolean;
  isUnauthorized: boolean;
  isRetrying: boolean;
  hasActiveFilters: boolean;
  onRetry: () => void;
  onClearFilters: () => void;
}

export default function EventListSection({
  events,
  isPending,
  isError,
  isUnauthorized,
  isRetrying,
  hasActiveFilters,
  onRetry,
  onClearFilters,
}: EventListSectionProps) {
  return (
    <section className="space-y-4" aria-labelledby="events-list-heading">
      <h2 id="events-list-heading">Your events</h2>

      {isPending || isUnauthorized ? (
        <EventsListSkeleton />
      ) : isError ? (
        <DashboardErrorState onRetry={onRetry} isRetrying={isRetrying} />
      ) : events.length === 0 && hasActiveFilters ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm">
          <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-muted">
            <SearchX className="size-6 text-muted-foreground" strokeWidth={1.8} />
          </div>

          <h3 className="text-xl font-bold text-foreground">
            No events match your filters
          </h3>

          <p className="body-regular mt-2 text-muted-foreground">
            Try a different search term or status filter.
          </p>

          <Button variant="outline" className="mt-5" onClick={onClearFilters}>
            Clear filters
          </Button>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm">
          <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary/10">
            <CalendarDays className="size-6 text-primary" strokeWidth={1.8} />
          </div>

          <h3 className="text-xl font-bold text-foreground">No events yet</h3>

          <p className="body-regular mt-2 text-muted-foreground">
            Events you create will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </section>
  );
}
