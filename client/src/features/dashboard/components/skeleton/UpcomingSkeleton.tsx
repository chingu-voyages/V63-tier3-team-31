import SkeletonBlock from "./SkeletonBlock";

function UpcomingCardSkeleton() {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <SkeletonBlock className="h-44 w-full rounded-none" />

      <div className="space-y-2 p-4">
        <SkeletonBlock className="h-4 w-4/5" />
        <SkeletonBlock className="h-3 w-1/2" />
        <SkeletonBlock className="h-3 w-2/3" />
      </div>
    </div>
  );
}

export default function UpcomingSkeleton() {
  return (
    <section className="min-w-0 space-y-4">
      <SkeletonBlock className="h-5 w-24" />

      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        <UpcomingCardSkeleton />
        <UpcomingCardSkeleton />
      </div>
    </section>
  );
}