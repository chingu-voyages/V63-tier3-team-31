import { Link } from "react-router";
import { ApiError } from "@/lib/ApiError";
import { showMessage } from "@/lib/showMessage";
import type { EventAnalyticsReport } from "../types";
import { useGenerateEventAnalytics } from "../hooks/useGenerateEventAnalytics";

interface EventAnalyticsActionsProps {
  userId: string | null;
  eventId: string;
  reportResponse:
    | { report: EventAnalyticsReport }
    | undefined;
}

export default function EventAnalyticsActions({
  userId,
  eventId,
  reportResponse,
}: EventAnalyticsActionsProps) {
  const generate = useGenerateEventAnalytics(userId, eventId);

  async function handleGenerate() {
    if (generate.isPending) return;

    try {
      await generate.mutateAsync();
      showMessage(
        "success",
        "Event analytics generated successfully",
        "event-analytics-success",
      );
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === undefined
          ? "Connection lost. Please try again"
          : "Something went wrong. Please try again";
      showMessage("error", message, "event-analytics-error");
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={() => void handleGenerate()}
        disabled={generate.isPending}
        className="h-11 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {generate.isPending
          ? "Generating analytics..."
          : "Generate Event Analytics"}
      </button>

      {reportResponse?.report && (
        <Link
          to={`/analytics?eventId=${encodeURIComponent(eventId)}`}
          className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          View Event Analytics
        </Link>
      )}
    </div>
  );
}
