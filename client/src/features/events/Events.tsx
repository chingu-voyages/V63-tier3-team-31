import { useEffect, useRef, useState } from "react";
import DashboardErrorState from "@/features/dashboard/components/DashboardErrorState";
import SummarySection from "@/features/dashboard/components/SummarySection";
import { mapEventList } from "@/features/dashboard/services/dashboardMappers";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/ApiError";
import EventFilters from "./components/EventFilters";
import EventListSection from "./components/EventListSection";
import EventPagination from "./components/EventPagination";
import EventsSummarySkeleton from "./components/skeleton/EventsSummarySkeleton";
import { useEventSummary, useEventsList } from "./hooks/useEventsQueries";
import type { EventListStatus } from "./services/eventsService";

export default function Events() {
  const { user, refreshUser } = useAuth();
  const userId = user?.id ?? null;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<EventListStatus>();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const summaryQuery = useEventSummary(userId);
  const listQuery = useEventsList(userId, { page, limit, search, status });
  const pagination = listQuery.data?.pagination;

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

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleStatusChange(value: EventListStatus | undefined) {
    setStatus(value);
    setPage(1);
  }

  function handleLimitChange(value: number) {
    setLimit(value);
    setPage(1);
  }

  function handleClearFilters() {
    setSearch("");
    setStatus(undefined);
    setPage(1);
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

      <EventFilters
        search={search}
        status={status}
        onSearchChange={handleSearchChange}
        onStatusChange={handleStatusChange}
      />

      <EventListSection
        events={events}
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        isUnauthorized={
          listQuery.error instanceof ApiError &&
          listQuery.error.status === 401
        }
        isRetrying={listQuery.isFetching}
        hasActiveFilters={Boolean(search.trim()) || status !== undefined}
        onRetry={handleListRetry}
        onClearFilters={handleClearFilters}
      />

      {pagination ? (
        <EventPagination
          page={pagination.page}
          limit={pagination.limit}
          totalItems={pagination.totalItems}
          totalPages={pagination.totalPages}
          isFetching={listQuery.isFetching}
          onPageChange={setPage}
          onLimitChange={handleLimitChange}
        />
      ) : null}
    </div>
  );
}
