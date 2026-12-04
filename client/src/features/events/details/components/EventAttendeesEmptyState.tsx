import { Users } from "lucide-react";

export default function EventAttendeesEmptyState() {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-border bg-card px-5 py-10 text-center sm:min-h-56">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Users className="size-6" />
      </span>
      <h3 className="mt-3 text-base font-semibold text-foreground">
        No attendees yet
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        When someone registers, they’ll appear here.
      </p>
    </div>
  );
}
