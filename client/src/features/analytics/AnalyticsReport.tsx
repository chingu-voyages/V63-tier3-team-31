import { Link } from "react-router";
import { ArrowLeft, CheckCircle2, DollarSign, Users } from "lucide-react";
import type { EventAnalyticsReport } from "../events/details/types";

interface AnalyticsReportProps {
  report: EventAnalyticsReport;
}

function formatDateTime(value: string | null) {
  if (!value) return "Not Provided";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not Provided";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatTime(value: string | null) {
  if (!value) return "Not Provided";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not Provided";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatPercent(value: number | null) {
  return value === null ? "Not Provided" : `${value}%`;
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
    </article>
  );
}

export default function AnalyticsReport({ report }: AnalyticsReportProps) {
  const { metrics } = report;
  const ticketRevenue =
    metrics.ticketRevenue === null || metrics.ticketRevenue === undefined
      ? null
      : Number(metrics.ticketRevenue);
  const revenue =
    ticketRevenue === null || !Number.isFinite(ticketRevenue)
      ? "Not Provided"
      : new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: metrics.event.currency,
        }).format(ticketRevenue);
  const demographics = metrics.demographics;

  return (
    <div className="space-y-5">
      <Link
        to={`/events/${encodeURIComponent(report.eventId)}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-4" />
        Back to Event Details
      </Link>

      <header className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">
          Saved event analytics
        </p>
        <h1 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
          {metrics.event.name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Generated {formatDateTime(report.generatedAt)}
        </p>
      </header>

      <section
        aria-labelledby="performance-overview"
        className="space-y-3"
      >
        <h2 id="performance-overview" className="text-lg font-bold">
          Performance overview
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Attendance rate"
            value={formatPercent(metrics.attendanceRate)}
            detail={`${metrics.checkedInAttendees} of ${metrics.registeredAttendees} registered attendees checked in`}
          />
          <MetricCard
            label="No-show rate"
            value={
              metrics.noShowRateFinalized
                ? formatPercent(metrics.noShowRate)
                : "Not Provided"
            }
            detail={
              metrics.noShowRateFinalized
                ? "Calculated after the event ended"
                : "Not finalized until the event ends, unless cancelled"
            }
          />
          <MetricCard
            label="Expected vs. actual"
            value={`${metrics.checkedInAttendees} / ${metrics.expectedAttendees}`}
            detail="Checked-in attendees / expected attendees"
          />
          <MetricCard
            label="Average check-in time"
            value={formatTime(metrics.averageCheckInTime)}
            detail="Average of recorded check-in timestamps"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="promotional-breakdown"
          className="rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 id="promotional-breakdown" className="font-bold">
            Promotional source breakdown
          </h2>
          {metrics.promotionalSourceBreakdown.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Not Provided</p>
          ) : (
            <dl className="mt-4 space-y-3">
              {metrics.promotionalSourceBreakdown.map((source) => (
                <div
                  key={source.source}
                  className="flex items-center justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <dt className="text-sm text-muted-foreground">
                    {source.source}
                  </dt>
                  <dd className="text-right text-sm font-semibold text-foreground">
                    <span aria-hidden="true">— </span>
                    {source.attendeeCount}{" "}
                    {source.attendeeCount === 1
                      ? "registration"
                      : "registrations"}
                    {source.percentage !== null
                      ? ` (${source.percentage}%)`
                      : ""}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section
          aria-labelledby="revenue-demographics"
          className="rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 id="revenue-demographics" className="font-bold">
            Revenue and demographics
          </h2>
          <dl className="mt-4 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <DollarSign className="size-4" />
                Estimated ticket revenue
              </dt>
              <dd className="text-right text-sm font-semibold">{revenue}</dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="size-4" />
                Age range
              </dt>
              <dd className="text-right text-sm font-semibold">
                {demographics?.ageRange || "Not Provided"}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-sm text-muted-foreground">Location</dt>
              <dd className="text-right text-sm font-semibold">
                {demographics?.location || "Not Provided"}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-sm text-muted-foreground">Occupation</dt>
              <dd className="text-right text-sm font-semibold">
                {demographics?.occupation || "Not Provided"}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section
        aria-labelledby="analysis-summary"
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <h2 id="analysis-summary" className="font-bold">
              Performance insight
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {report.summary || "Not Provided"}
            </p>
          </div>
        </div>

        {report.insights.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Key insights</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {report.insights.map((insight, index) => (
                <li key={`${insight}-${index}`}>{insight}</li>
              ))}
            </ul>
          </div>
        )}

        {report.recommendations.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Recommendations</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {report.recommendations.map((recommendation, index) => (
                <li key={`${recommendation}-${index}`}>{recommendation}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
