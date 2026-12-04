import { ChevronLeft, ChevronRight } from "lucide-react";
import type { EventAttendee } from "../types";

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
}

export default function EventAttendeeTable({
  attendees,
  page,
  totalItems,
  totalPages,
  isLoadingPage,
  onPageChange,
}: EventAttendeeTableProps) {
  return (
    <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
      <div className="grid grid-cols-[1.4fr_1.4fr_auto_auto] gap-4 bg-muted px-5 py-3 text-xs font-medium text-muted-foreground">
        <span>Name</span>
        <span>Email</span>
        <span>Registration ID</span>
        <span>Registration date</span>
      </div>
      {isLoadingPage ? (
        <div className="animate-pulse space-y-3 p-5">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-5 rounded bg-muted" />
          ))}
        </div>
      ) : (
        attendees.map((attendee) => (
          <div
            key={attendee.id}
            className="grid grid-cols-[1.4fr_1.4fr_auto_auto] items-center gap-4 border-t border-border px-5 py-3.5 text-sm"
          >
            <span className="font-medium text-foreground">{attendee.name}</span>
            <span className="min-w-0 truncate text-muted-foreground">
              {attendee.email || "—"}
            </span>
            <span className="text-muted-foreground">
              {attendee.registrationId}
            </span>
            <span className="whitespace-nowrap text-muted-foreground">
              {formatAttendeeDate(attendee.registeredAt)}
            </span>
          </div>
        ))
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
