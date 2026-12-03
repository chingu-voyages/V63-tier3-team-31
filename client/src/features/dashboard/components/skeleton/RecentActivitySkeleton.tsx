import SkeletonBlock from "./SkeletonBlock";

export default function RecentActivitySkeleton() {
  return (
    <section className="min-w-0 space-y-4">
      <SkeletonBlock className="h-5 w-28" />

      <div className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <SkeletonBlock className="size-8 shrink-0 rounded-full" />

            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBlock className="h-3 w-4/5" />
              <SkeletonBlock className="h-2 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}