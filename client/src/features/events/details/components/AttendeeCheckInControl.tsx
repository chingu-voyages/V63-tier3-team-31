import { RotateCcw } from "lucide-react";

interface AttendeeCheckInControlProps {
  attendeeName: string;
  checkedIn: boolean;
  isPending: boolean;
  isUndoPending: boolean;
  onCheckIn: () => void;
  onUndoCheckIn: () => void;
}

export default function AttendeeCheckInControl({
  attendeeName,
  checkedIn,
  isPending,
  isUndoPending,
  onCheckIn,
  onUndoCheckIn,
}: AttendeeCheckInControlProps) {
  const isDisabled = checkedIn ? isUndoPending : isPending;

  return (
    <button
      type="button"
      aria-label={
        checkedIn
          ? `Undo check-in for ${attendeeName}`
          : `Check in ${attendeeName}`
      }
      disabled={isDisabled}
      onClick={checkedIn ? onUndoCheckIn : onCheckIn}
      className={`inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-70 ${
        checkedIn
          ? "border border-amber-600/20 bg-amber-600/10 text-amber-800 hover:bg-amber-600/20"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      }`}
    >
      {checkedIn ? (
        <RotateCcw aria-hidden="true" className="size-3.5" />
      ) : null}
      {checkedIn
        ? isUndoPending
          ? "Undoing..."
          : "Undo Check-in"
        : isPending
          ? "Checking in..."
          : "Check in"}
    </button>
  );
}
