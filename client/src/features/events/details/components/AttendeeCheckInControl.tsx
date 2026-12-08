import { Check } from "lucide-react";

interface AttendeeCheckInControlProps {
  attendeeName: string;
  checkedIn: boolean;
  isPending: boolean;
  onCheckIn: () => void;
}

export default function AttendeeCheckInControl({
  attendeeName,
  checkedIn,
  isPending,
  onCheckIn,
}: AttendeeCheckInControlProps) {
  return (
    <button
      type="button"
      aria-label={
        checkedIn ? `${attendeeName} is checked in` : `Check in ${attendeeName}`
      }
      disabled={checkedIn || isPending}
      onClick={onCheckIn}
      className={`inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-70 ${
        checkedIn
          ? "border border-emerald-600/20 bg-emerald-600/10 text-emerald-700"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      }`}
    >
      {checkedIn && <Check aria-hidden="true" className="size-3.5" />}
      {checkedIn ? "Checked in" : isPending ? "Checking in..." : "Check in"}
    </button>
  );
}
