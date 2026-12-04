import SkeletonBlock from "./SkeletonBlock";

export default function HappeningNowSkeleton() {
  return (
    <section className="space-y-4">
      <SkeletonBlock className="h-5 w-28" />

      <div className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:grid-cols-[40%_minmax(0,1fr)]">
        {/* Event image */}
        <SkeletonBlock className="h-48 w-full rounded-none md:h-44" />

        {/* Event information */}
        <div className="flex min-w-0 flex-col justify-center gap-3 p-4">
          <SkeletonBlock className="h-5 w-32" />
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="h-3 w-20" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-9 w-28" />
        </div>
      </div>
    </section>
  );
}