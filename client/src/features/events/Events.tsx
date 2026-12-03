import { useEffect, useRef } from "react";
import DashboardErrorState from "@/features/dashboard/components/DashboardErrorState";
import SummarySection from "@/features/dashboard/components/SummarySection";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/ApiError";
import EventsSummarySkeleton from "./components/skeleton/EventsSummarySkeleton";
import { useEventSummary } from "./hooks/useEventsQueries";

export default function Events() {
  const { user, refreshUser } = useAuth();
  const userId = user?.id ?? null;

  const summaryQuery = useEventSummary(userId);
  const isUnauthorized =
    summaryQuery.error instanceof ApiError && summaryQuery.error.status === 401;
  const isRetrying = summaryQuery.isFetching;

  const hasHandledUnauthorized = useRef(false);

  useEffect(() => {
    if (!isUnauthorized || hasHandledUnauthorized.current) {
      return;
    }

    hasHandledUnauthorized.current = true;
    void refreshUser();
  }, [isUnauthorized, refreshUser]);

  function handleRetry() {
    void summaryQuery.refetch();
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="space-y-1">
        <h1>Events</h1>
        <p className="body-regular text-muted-foreground">
          Manage and track your events.
        </p>
      </header>

      {summaryQuery.isPending || isUnauthorized ? (
        <EventsSummarySkeleton />
      ) : summaryQuery.isError ? (
        <DashboardErrorState onRetry={handleRetry} isRetrying={isRetrying} />
      ) : summaryQuery.data ? (
        <SummarySection summary={summaryQuery.data} />
      ) : null}
    </div>
  );
}
