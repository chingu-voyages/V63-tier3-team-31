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
      const status = error instanceof ApiError ? error.status : undefined;
      const apiMessage =
        error instanceof ApiError &&
        typeof error.data === "object" &&
        error.data !== null &&
        "error" in error.data &&
        typeof error.data.error === "string"
          ? error.data.error
          : error instanceof Error
            ? error.message
            : "Unknown analytics error";
      const providerBusy =
        status === 503 &&
        apiMessage === "AI analytics provider is experiencing high demand";
      const message =
        status === 429
          ? "AI report generation is being rate-limited. Please try again later."
          : status === 503 && apiMessage === "AI analytics is not configured"
            ? "AI analytics isn't configured for this deployment. Please contact the site administrator."
            : providerBusy
              ? "The AI provider is experiencing high demand right now. Please try again in a few minutes."
              : status === 504
                ? "Generating the report took too long. Please try again later."
                : status === 502
                  ? "The AI provider couldn't return a valid report. Please try again later."
                  : status === undefined
                    ? "Connection problem. Check your internet connection and try again."
                    : "We couldn't generate the report right now. Please try again later.";

      console.error("Event analytics generation failed", {
        status: status ?? null,
        message: apiMessage,
      });
      showMessage(
        providerBusy ? "warning" : "error",
        message,
        "event-analytics-error",
      );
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
