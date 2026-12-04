import SkeletonBlock from "./SkeletonBlock";

export default function SummarySkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
        >
          <div className="space-y-2">
            <SkeletonBlock className="h-5 w-6" />
            <SkeletonBlock className="h-2 w-14" />
          </div>

          <SkeletonBlock className="size-9 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  );
}