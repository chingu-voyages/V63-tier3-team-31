import BackToEventsLink from "./BackToEventsLink";

export default function EventDetailsLoading() {
  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-8">
      <BackToEventsLink />
      <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
        Event Details
      </h1>
      <div
        role="status"
        aria-label="Loading event details"
        className="animate-pulse space-y-5"
      >
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="h-48 bg-muted sm:h-64" />
          <div className="space-y-4 p-5 sm:p-7">
            <div className="h-6 w-24 rounded-full bg-muted" />
            <div className="h-8 w-3/4 rounded bg-muted" />
            <div className="h-5 w-full rounded bg-muted" />
            <div className="grid gap-4 pt-3 sm:grid-cols-2">
              <div className="h-12 rounded bg-muted" />
              <div className="h-12 rounded bg-muted" />
              <div className="h-12 rounded bg-muted" />
              <div className="h-12 rounded bg-muted" />
            </div>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="h-28 rounded-xl border border-border bg-card" />
          <div className="h-28 rounded-xl border border-border bg-card" />
          <div className="h-28 rounded-xl border border-border bg-card" />
        </div>
        <div className="h-64 rounded-xl border border-border bg-card" />
        <span className="sr-only">Loading event details</span>
      </div>
    </div>
  );
}
