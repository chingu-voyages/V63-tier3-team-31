import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import type { EventAttendee } from "../types";
import AttendeeCheckInControl from "./AttendeeCheckInControl";

const pageSize = 6;

function formatAttendeeDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function pageNumbers(page: number, totalPages: number) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (page <= 2) return [1, 2, 3, "ellipsis", totalPages] as const;
  if (page >= totalPages - 1) {
    return [1, "ellipsis", totalPages - 2, totalPages - 1, totalPages] as const;
  }
  return [1, "ellipsis", page - 1, page, page + 1, "ellipsis", totalPages] as const;
}

interface EventAttendeeTableProps {
  attendees: EventAttendee[];
  page: number;
  totalItems: number;
  totalPages: number;
  isLoadingPage: boolean;
  onPageChange: (page: number) => void;
  checkingInAttendeeId: string | null;
  undoingAttendeeId: string | null;
  onCheckIn: (attendeeId: string) => void;
  onUndoCheckIn: (attendee: EventAttendee) => void;
  onEdit?: (attendee: EventAttendee) => void;
}

export default function EventAttendeeTable({
  attendees,
  page,
  totalItems,
  totalPages,
  isLoadingPage,
  onPageChange,
  checkingInAttendeeId,
  undoingAttendeeId,
  onCheckIn,
  onUndoCheckIn,
  onEdit,
}: EventAttendeeTableProps) {
  return (
    <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
      {isLoadingPage ? (
        <div className="overflow-x-auto">
          <div className="min-w-262.5 animate-pulse space-y-3 p-5">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="h-5 rounded bg-muted" />
            ))}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-262.5 table-fixed text-left text-sm">
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[19%]" />
              <col className="w-[15%]" />
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[12%]" />
              <col className="w-[14%]" />
            </colgroup>
            <thead className="bg-muted text-xs font-medium text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Email</th>
                <th scope="col" className="px-4 py-3">Registration ID</th>
                <th scope="col" className="px-4 py-3">Promotional source</th>
                <th scope="col" className="px-4 py-3">Registration date</th>
                <th scope="col" className="px-4 py-3">Check-in status</th>
                <th scope="col" className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {attendees.map((attendee) => (
                <tr key={attendee.id} className="group border-t border-border">
                  <td className="px-4 py-3.5">
                    <span
                      title={attendee.name}
                      className="block truncate font-medium text-foreground"
                    >
                      {attendee.name}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      title={attendee.email ?? undefined}
                      className="block truncate text-muted-foreground"
                    >
                      {attendee.email || "—"}
                    </span>
                  </td>
                  <td className="truncate px-4 py-3.5 text-muted-foreground">
                    {attendee.registrationId}
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground">
                    {attendee.promotionalSource || "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                    {formatAttendeeDate(attendee.registeredAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={
                        attendee.checkedIn
                          ? "font-medium text-emerald-700"
                          : "text-muted-foreground"
                      }
                    >
                      {attendee.checkedIn ? "Checked in" : "Not checked in"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-start gap-2">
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
                          className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground opacity-0 transition hover:bg-muted hover:text-foreground focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 group-hover:opacity-100"
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
        <p className="text-xs text-muted-foreground">
          Showing {(page - 1) * pageSize + 1}–
          {Math.min(page * pageSize, totalItems)} of{" "}
          {totalItems} attendees
        </p>
        <nav aria-label="Attendee pages" className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous attendee page"
            disabled={page === 1 || isLoadingPage}
            onClick={() => onPageChange(page - 1)}
            className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
          </button>
          {pageNumbers(page, totalPages).map((pageNumber, index) =>
            pageNumber === "ellipsis" ? (
              <span
                key={`ellipsis-${index}`}
                aria-hidden="true"
                className="px-1 text-muted-foreground"
              >
                …
              </span>
            ) : (
              <button
                key={pageNumber}
                type="button"
                aria-label={`Attendee page ${pageNumber}`}
                aria-current={pageNumber === page ? "page" : undefined}
                disabled={isLoadingPage}
                onClick={() => onPageChange(pageNumber)}
                className={`flex size-9 items-center justify-center rounded-lg border text-sm transition ${
                  pageNumber === page
                    ? "border-primary/30 bg-primary/10 font-medium text-primary"
                    : "border-border text-foreground hover:bg-muted"
                }`}
              >
                {pageNumber}
              </button>
            ),
          )}
          <button
            type="button"
            aria-label="Next attendee page"
            disabled={page >= totalPages || isLoadingPage}
            onClick={() => onPageChange(page + 1)}
            className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted disabled:opacity-40"
          >
            <ChevronRight className="size-4" />
          </button>
        </nav>
      </div>
    </div>
  );
}
