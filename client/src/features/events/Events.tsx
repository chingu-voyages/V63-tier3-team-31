import { useEffect, useRef } from "react";
import DashboardErrorState from "@/features/dashboard/components/DashboardErrorState";
import SummarySection from "@/features/dashboard/components/SummarySection";
import { mapEventList } from "@/features/dashboard/services/dashboardMappers";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/ApiError";
import EventListSection from "./components/EventListSection";
import EventsSummarySkeleton from "./components/skeleton/EventsSummarySkeleton";
import { useEventSummary, useEventsList } from "./hooks/useEventsQueries";

const eventListParams = {
  page: 1,
  limit: 50,
};

export default function Events() {
  const { user, refreshUser } = useAuth();
  const userId = user?.id ?? null;

  const summaryQuery = useEventSummary(userId);
  const listQuery = useEventsList(userId, eventListParams);

  const isUnauthorized =
    (summaryQuery.error instanceof ApiError &&
      summaryQuery.error.status === 401) ||
    (listQuery.error instanceof ApiError && listQuery.error.status === 401);
  const isSummaryRetrying = summaryQuery.isFetching;
  const events = listQuery.data ? mapEventList(listQuery.data.events) : [];

  const hasHandledUnauthorized = useRef(false);

  useEffect(() => {
    if (!isUnauthorized || hasHandledUnauthorized.current) {
      return;
    }

    hasHandledUnauthorized.current = true;
    void refreshUser();
  }, [isUnauthorized, refreshUser]);

  function handleSummaryRetry() {
    void summaryQuery.refetch();
  }

  function handleListRetry() {
    void listQuery.refetch();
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
        <DashboardErrorState
          onRetry={handleSummaryRetry}
          isRetrying={isSummaryRetrying}
        />
      ) : summaryQuery.data ? (
        <SummarySection summary={summaryQuery.data} />
      ) : null}

      <EventListSection
        events={events}
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        isUnauthorized={
          listQuery.error instanceof ApiError &&
          listQuery.error.status === 401
        }
        isRetrying={listQuery.isFetching}
        onRetry={handleListRetry}
      />
    </div>
  );
}
