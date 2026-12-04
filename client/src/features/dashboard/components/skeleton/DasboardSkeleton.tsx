import SummarySkeleton from "./SummarySkeleton";
import HappeningNowSkeleton from "./HappeningNowSkeleton";
import UpcomingSkeleton from "./UpcomingSkeleton";
import RecentActivitySkeleton from "./RecentActivitySkeleton";

export default function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard data"
      aria-busy="true"
      className="min-w-0 space-y-8"
    >
      <SummarySkeleton />

      <HappeningNowSkeleton />

      <div className="grid min-w-0 grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <UpcomingSkeleton />
        </div>

        <div className="min-w-0">
          <RecentActivitySkeleton />
        </div>
      </div>

      <span className="sr-only">Loading dashboard data...</span>
    </div>
  );
}