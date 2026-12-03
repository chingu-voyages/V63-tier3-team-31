import SkeletonBlock from "@/features/dashboard/components/skeleton/SkeletonBlock";

function EventCardSkeleton() {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <SkeletonBlock className="h-5 w-2/3" />
        <SkeletonBlock className="h-6 w-20 shrink-0 rounded-full" />
      </div>

      <div className="mt-4 space-y-3">
        <SkeletonBlock className="h-3 w-3/4" />
        <SkeletonBlock className="h-3 w-1/2" />
      </div>
    </div>
  );
}

export default function EventsListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading events list"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <EventCardSkeleton />
      <EventCardSkeleton />
      <EventCardSkeleton />
    </div>
  );
}
