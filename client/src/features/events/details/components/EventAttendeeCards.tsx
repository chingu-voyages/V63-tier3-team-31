import { ChevronRight, Pencil } from "lucide-react";
import type { EventAttendee } from "../types";
import AttendeeCheckInControl from "./AttendeeCheckInControl";

function formatAttendeeDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

interface EventAttendeeCardsProps {
  attendees: EventAttendee[];
  totalItems: number;
  visibleCount: number;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  checkingInAttendeeId: string | null;
  undoingAttendeeId: string | null;
  onCheckIn: (attendeeId: string) => void;
  onUndoCheckIn: (attendee: EventAttendee) => void;
  onEdit?: (attendee: EventAttendee) => void;
}

export default function EventAttendeeCards({
  attendees,
  totalItems,
  visibleCount,
  isLoadingMore,
  onLoadMore,
  checkingInAttendeeId,
  undoingAttendeeId,
  onCheckIn,
  onUndoCheckIn,
  onEdit,
}: EventAttendeeCardsProps) {
  return (
    <div className="space-y-2 md:hidden">
      {attendees.map((attendee) => (
        <article
          key={attendee.id}
          className="rounded-xl border border-border bg-card p-3.5 shadow-sm"
        >
          <p
            title={attendee.name}
            className="truncate text-sm font-semibold text-foreground"
          >
            {attendee.name}
          </p>
          <p
            title={attendee.email ?? undefined}
            className="mt-0.5 truncate text-xs text-muted-foreground"
          >
            {attendee.email || "No email provided"}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-[11px] text-muted-foreground">
                Registration ID
              </dt>
              <dd className="mt-0.5 text-xs font-medium text-foreground">
                {attendee.registrationId}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">
                Registration date
              </dt>
              <dd className="mt-0.5 text-xs font-medium text-foreground">
                {formatAttendeeDate(attendee.registeredAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">
                Promotional source
              </dt>
              <dd className="mt-0.5 text-xs font-medium text-foreground">
                {attendee.promotionalSource || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">
                Check-in status
              </dt>
              <dd
                className={`mt-0.5 text-xs font-medium ${
                  attendee.checkedIn
                    ? "text-emerald-700"
                    : "text-muted-foreground"
                }`}
              >
                {attendee.checkedIn ? "Checked in" : "Not checked in"}
              </dd>
            </div>
          </dl>
          <div className="mt-3 flex items-center justify-between gap-2">
            <AttendeeCheckInControl
              attendeeName={attendee.name}
              checkedIn={attendee.checkedIn}
              isPending={checkingInAttendeeId === attendee.id}
              isUndoPending={undoingAttendeeId === attendee.id}
              onCheckIn={() => onCheckIn(attendee.id)}
              onUndoCheckIn={() => onUndoCheckIn(attendee)}
            />
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(attendee)}
                aria-label={`Edit ${attendee.name}`}
                title={`Edit ${attendee.name}`}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>
        </article>
      ))}
      <p className="py-1 text-center text-xs text-muted-foreground">
        Showing {Math.min(visibleCount, totalItems)} of {totalItems} attendees
      </p>
      {visibleCount < totalItems && (
        <button
          type="button"
          disabled={isLoadingMore}
          onClick={onLoadMore}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-60"
        >
          {isLoadingMore ? "Loading..." : "Load More"}
          {!isLoadingMore && <ChevronRight className="size-4 rotate-90" />}
        </button>
      )}
    </div>
  );
}
