import { CalendarDays, CalendarClock, CheckCircle2, Clock3 } from "lucide-react";
import type { DashboardSummary } from "../types";
import SummaryCard from "./SummaryCard";

interface SummarySectionProps {
  summary: DashboardSummary;
}

export default function SummarySection({ summary }: SummarySectionProps) {
  return (
    <section
      className="
        grid gap-4
        grid-cols-2
        xl:grid-cols-4
      "
    >
      <SummaryCard
        label="Total Events"
        value={summary.totalEvents}
        icon={<CalendarDays className="size-5 text-primary" />}
        iconWrapperClassName="bg-primary/10"
      />

      <SummaryCard
        label="Ongoing"
        value={summary.ongoing}
        icon={<Clock3 className="size-5 text-emerald-600" />}
        iconWrapperClassName="bg-emerald-100"
      />

      <SummaryCard
        label="Upcoming"
        value={summary.upcoming}
        icon={<CalendarClock className="size-5 text-primary" />}
        iconWrapperClassName="bg-primary/10"
      />

      <SummaryCard
        label="Completed"
        value={summary.completed}
        icon={<CheckCircle2 className="size-5 text-slate-500" />}
        iconWrapperClassName="bg-muted"
      />
    </section>
  );
}