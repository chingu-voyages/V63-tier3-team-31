import { CalendarDays, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyEventsStateProps {
  onCreateEvent: () => void;
}

export default function EmptyEventsState({
  onCreateEvent,
}: EmptyEventsStateProps) {
  return (
    <section className="rounded-2xl border border-border bg-card px-6 py-12 shadow-sm sm:py-16">
      <div className="flex flex-col items-center text-center">
        {/* Icon */}
        <div className="mb-6 flex size-18.5 items-center justify-center rounded-[22px] bg-primary/10">
          <CalendarDays
            className="size-8 text-primary"
            strokeWidth={1.8}
          />
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-foreground">
          No events yet
        </h2>

        {/* Description */}
        <p className="mt-3 text-base text-muted-foreground">
          Create your first event to get started.
        </p>

        {/* Action */}
        <Button
          onClick={onCreateEvent}
          className="mt-8 gap-2 px-7"
        >
          <Plus className="size-5" />
          Create an Event
        </Button>
      </div>
    </section>
  );
}