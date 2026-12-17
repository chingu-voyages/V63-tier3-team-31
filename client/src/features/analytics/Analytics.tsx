import { useSearchParams, Link, Navigate } from "react-router";
import { useAuth } from "../auth/context/AuthContext";
import { useEventAnalytics } from "../events/details/hooks/useEventDetailsQueries";
import AnalyticsReport from "./AnalyticsReport";

export default function Analytics() {
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get("eventId");
  const { user } = useAuth();
  const isRegistered = user?.accountType === "registered";
  const reportQuery = useEventAnalytics(
    isRegistered ? user.id : null,
    eventId ?? undefined,
  );

  if (!isRegistered) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!eventId) {
    return (
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-bold">Event Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Select an event to view its saved analytics.
        </p>
      </div>
    );
  }

  if (reportQuery.isPending) {
    return (
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-bold">Event Analytics</h1>
        <div
          role="status"
          className="h-64 animate-pulse rounded-xl border border-border bg-muted"
        >
          Loading analytics...
        </div>
      </div>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <div className="space-y-4 p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl font-bold">Event Analytics</h1>
        <section
          role="alert"
          className="rounded-xl border border-destructive/30 bg-card p-5"
        >
          <p className="text-sm text-destructive">
            Saved analytics are unavailable or have not been generated.
          </p>
          <Link
            to={`/events/${encodeURIComponent(eventId)}`}
            className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
          >
            Back to Event Details
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">
        <AnalyticsReport report={reportQuery.data.report} />
      </div>
    </div>
  );
}