import SummarySkeleton from "@/features/dashboard/components/skeleton/SummarySkeleton";

export default function EventsSummarySkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading events summary"
      aria-busy="true"
      className="min-w-0"
    >
      <SummarySkeleton />

      <span className="sr-only">Loading events summary...</span>
    </div>
  );
}
