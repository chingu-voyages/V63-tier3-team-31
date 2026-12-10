import type { ReactNode } from "react";
import { CheckCircle2, Ticket, UserPlus, Users } from "lucide-react";
import type { EventDetailsResponse } from "../types";

interface MetricCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  note: string;
  tone: "blue" | "green";
}

function MetricCard({ icon, label, value, note, tone }: MetricCardProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {value}
          </p>
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            {label}
          </p>
        </div>
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
            tone === "green"
              ? "bg-emerald-50 text-emerald-600"
              : "bg-blue-50 text-blue-600"
          }`}
        >
          {icon}
        </span>
      </div>
      <p
        className={`mt-2 text-xs ${
          note === "Real-time" ? "text-emerald-700" : "text-muted-foreground"
        }`}
      >
        {note === "Real-time" && (
          <span aria-hidden="true" className="mr-1">
            ●
          </span>
        )}
        {note}
      </p>
    </section>
  );
}

function formatCurrency(amount: string, currency: string) {
  const value = Number(amount);
  const hasMinorUnits = value % 1 !== 0;

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: hasMinorUnits ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export default function EventMetrics({
  event,
}: {
  event: EventDetailsResponse;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        icon={<Users className="size-5" />}
        label="Expected Attendees"
        value={event.expectedAttendance}
        note="Event estimate"
        tone="blue"
      />
      <MetricCard
        icon={<UserPlus className="size-5" />}
        label="Registered Attendees"
        value={event.registeredAttendeeCount}
        note="Real-time"
        tone="green"
      />
      <MetricCard
        icon={<CheckCircle2 className="size-5" />}
        label="Confirmed Check-ins"
        value={event.confirmedCheckInCount}
        note="Real-time"
        tone="green"
      />
      <MetricCard
        icon={<Ticket className="size-5" />}
        label="Ticket Price"
        value={formatCurrency(event.ticketPrice, event.currency)}
        note="Per ticket"
        tone="blue"
      />
    </div>
  );
}
