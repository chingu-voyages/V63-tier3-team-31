import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import type { DashboardEvent } from "../types";
import UpcomingEventCard from "./UpcomingEventCard";

interface UpcomingSectionProps {
  events: DashboardEvent[];
}

export default function UpcomingSection({ events }: UpcomingSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2>Up next</h2>

        <Link
          to="/events"
          className={buttonVariants({
            variant: "ghost",
            className: "px-0 text-primary hover:text-primary",
          })}
        >
          View all events →
        </Link>
      </div>

      {events.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <p className="body-medium text-muted-foreground">No upcoming events yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
          {events.map((event) => (
            <UpcomingEventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </section>
  );
}