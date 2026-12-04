import { useCallback, useEffect, useRef, useState } from "react";
import EmptyEventsState from "./components/EmptyEventsState";
import HappeningNowSection from "./components/HappeningNowSection";
import RecentActivitySection from "./components/RecentActivitySection";
import SummarySection from "./components/SummarySection";
import UpcomingSection from "./components/UpcomingSection";
import WelcomeBanner from "./components/WelcomeBanner";
import { useAuth } from "../auth/context/AuthContext";
import DashboardSkeleton from "./components/skeleton/DasboardSkeleton";
import DashboardErrorState from "./components/DashboardErrorState";
import {
  useDashboardSummary,
  useHappeningNowEvent,
  useRecentActivities,
  useUpcomingEvents,
} from "./hooks/useDashboardQueries";
import type { DashboardSummary } from "./types";
import { ApiError } from "@/lib/ApiError";
import CreateEventModal from "../events/components/CreateEventModal";

const emptySummary: DashboardSummary = {
  totalEvents: 0,
  ongoing: 0,
  upcoming: 0,
  completed: 0,
};

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const userId = user?.id ?? null;

  const summaryQuery = useDashboardSummary(userId);
  const happeningNowQuery = useHappeningNowEvent(userId);
  const upcomingQuery = useUpcomingEvents(userId);
  const activitiesQuery = useRecentActivities(userId);

  const queries = [
    summaryQuery,
    happeningNowQuery,
    upcomingQuery,
    activitiesQuery,
  ];

  const isPending = queries.some((query) => query.isPending);
  const isError = queries.some((query) => query.isError);
  const isUnauthorized = queries.some(
    (query) => query.error instanceof ApiError && query.error.status === 401,
  );
  const isRetrying = queries.some((query) => query.isFetching);

  const hasHandledUnauthorized = useRef(false);
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const closeCreateEvent = useCallback(() => setIsCreateEventOpen(false), []);

  useEffect(() => {
    if (!isUnauthorized || hasHandledUnauthorized.current) {
      return;
    }

    hasHandledUnauthorized.current = true;
    void refreshUser();
  }, [isUnauthorized, refreshUser]);

  function handleCreateEvent() {
    setIsCreateEventOpen(true);
  }

  function handleViewAllEvents() {
    console.log("Navigate to /events");
  }

  function handleRetry() {
    void Promise.all([
      summaryQuery.refetch(),
      happeningNowQuery.refetch(),
      upcomingQuery.refetch(),
      activitiesQuery.refetch(),
    ]);
  }

  const summary = summaryQuery.data ?? emptySummary;
  const hasNoEvents = summary.totalEvents === 0;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <WelcomeBanner
        userName={user?.name || "Guest"}
        onCreateEvent={handleCreateEvent}
      />

      {isPending || isUnauthorized ? (
        <DashboardSkeleton />
      ) : isError ? (
        <DashboardErrorState onRetry={handleRetry} isRetrying={isRetrying} />
      ) : (
        <>
          <SummarySection summary={summary} />

          {hasNoEvents ? (
            <EmptyEventsState onCreateEvent={handleCreateEvent} />
          ) : (
            <>
              <HappeningNowSection event={happeningNowQuery.data ?? null} />

              <div className="grid min-w-0 grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <UpcomingSection
                    events={upcomingQuery.data ?? []}
                    onViewAllEvents={handleViewAllEvents}
                  />
                </div>

                <div className="min-w-0">
                  <RecentActivitySection
                    activities={activitiesQuery.data ?? []}
                  />
                </div>
              </div>
            </>
          )}
        </>
      )}

      {isCreateEventOpen && <CreateEventModal onClose={closeCreateEvent} />}
    </div>
  );
}
