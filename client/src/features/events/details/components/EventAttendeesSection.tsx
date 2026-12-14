import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/ApiError";
import { showApiError, showMessage } from "@/lib/showMessage";
import type {
  AttendeeSuggestion,
  EventAttendee,
  EventAttendeesResponse,
} from "../types";
import { useCheckInAttendee } from "../hooks/useCheckInAttendee";
import { useUndoCheckInAttendee } from "../hooks/useUndoCheckInAttendee";
import { useEventAttendees } from "../hooks/useEventDetailsQueries";
import AddAttendeeDialog from "./AddAttendeeDialog";
import EventAttendeeSearch from "./EventAttendeeSearch";
import EventAttendeeCards from "./EventAttendeeCards";
import EventAttendeeTable from "./EventAttendeeTable";
import UndoCheckInDialog from "./UndoCheckInDialog";
import EventAttendeesEmptyState from "./EventAttendeesEmptyState";
import EventAttendeesLoading from "./EventAttendeesLoading";

const mobilePageStep = 3;

interface EventAttendeesSectionProps {
  userId: string | null;
  eventId: string;
  registeredAttendeeCount: number;
}

export default function EventAttendeesSection({
  userId,
  eventId,
  registeredAttendeeCount,
}: EventAttendeesSectionProps) {
  const queryClient = useQueryClient();
  const addAttendeeButtonRef = useRef<HTMLButtonElement>(null);
  const undoInFlightRef = useRef(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [undoingAttendee, setUndoingAttendee] =
    useState<EventAttendee | null>(null);
  const [editingAttendee, setEditingAttendee] =
    useState<EventAttendee | null>(null);
  const [selectedAttendeeId, setSelectedAttendeeId] = useState<string | null>(
    null,
  );
  const checkInMutation = useCheckInAttendee(userId, eventId);
  const undoCheckInMutation = useUndoCheckInAttendee(userId, eventId);
  const [queryPage, setQueryPage] = useState(1);
  const [desktopPage, setDesktopPage] = useState(1);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(mobilePageStep);
  const attendeesQuery = useEventAttendees(
    userId,
    eventId,
    queryPage,
    selectedAttendeeId,
  );

  const attendeePages = Array.from(
    { length: Math.max(queryPage, desktopPage) },
    (_, index) =>
      queryClient.getQueryData<EventAttendeesResponse>([
        "events",
        "attendees",
        userId,
        eventId,
        index + 1,
        ...(selectedAttendeeId ? [selectedAttendeeId] : []),
      ]),
  )
    .filter((page): page is EventAttendeesResponse => page !== undefined)
    .sort((first, second) => first.pagination.page - second.pagination.page);
  const contiguousPages: EventAttendeesResponse[] = [];
  for (let pageNumber = 1; pageNumber <= attendeePages.length; pageNumber += 1) {
    const page = attendeePages.find(
      (loadedPage) => loadedPage.pagination.page === pageNumber,
    );
    if (!page) break;
    contiguousPages.push(page);
  }

  const attendees = contiguousPages.flatMap((page) => page.attendees);
  const pagination = attendeePages[0]?.pagination;
  const totalItems = pagination?.totalItems ?? registeredAttendeeCount;
  const totalPages = pagination?.totalPages ?? 0;
  const currentPage = attendeePages.find(
    (page) => page.pagination.page === desktopPage,
  );
  const currentAttendees = currentPage?.attendees ?? [];

  function goToPage(page: number) {
    if (page === desktopPage || attendeesQuery.isFetching) return;
    setDesktopPage(page);
    setQueryPage(page);
  }

  function loadMore() {
    if (attendees.length > mobileVisibleCount) {
      setMobileVisibleCount((visibleCount) => visibleCount + mobilePageStep);
      return;
    }

    let nextPage = 1;
    while (
      attendeePages.some((loadedPage) => loadedPage.pagination.page === nextPage)
    ) {
      nextPage += 1;
    }
    if (nextPage <= totalPages && !attendeesQuery.isFetching) {
      setQueryPage(nextPage);
    }
  }

  function closeAddDialog() {
    setIsAddDialogOpen(false);
    setEditingAttendee(null);
    requestAnimationFrame(() => addAttendeeButtonRef.current?.focus());
  }

  function openEditDialog(attendee: EventAttendee) {
    setEditingAttendee(attendee);
    setIsAddDialogOpen(true);
  }

  function handleSearchSelection(attendee: AttendeeSuggestion | null) {
    setSelectedAttendeeId(attendee?.id ?? null);
    setQueryPage(1);
    setDesktopPage(1);
    setMobileVisibleCount(mobilePageStep);
  }

  async function checkIn(attendeeId: string) {
    try {
      await checkInMutation.mutateAsync(attendeeId);
      showMessage(
        "success",
        "Attendee checked in",
        "attendee-check-in-success",
      );
    } catch (error) {
      showApiError(error, "attendee-check-in-error");
    }
  }

  function requestUndoCheckIn(attendee: EventAttendee) {
    if (undoInFlightRef.current || undoCheckInMutation.isPending) return;
    setUndoingAttendee(attendee);
  }

  async function undoCheckIn() {
    if (!undoingAttendee || undoInFlightRef.current) return;

    undoInFlightRef.current = true;
    try {
      await undoCheckInMutation.mutateAsync(undoingAttendee.id);
      setUndoingAttendee(null);
      showMessage(
        "success",
        "Attendee check-in undone",
        "attendee-check-in-undo-success",
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setUndoingAttendee(null);
        showMessage(
          "info",
          "This attendee is already not checked in",
          "attendee-check-in-undo-conflict",
        );
        return;
      }

      if (error instanceof ApiError && error.status === undefined) {
        showMessage(
          "error",
          "Connection lost. Please try again",
          "attendee-check-in-undo-error",
        );
        return;
      }

      if (
        error instanceof ApiError &&
        typeof error.status === "number" &&
        error.status >= 500
      ) {
        showMessage(
          "error",
          "Something went wrong. Please try again",
          "attendee-check-in-undo-error",
        );
        return;
      }

      showApiError(error, "attendee-check-in-undo-error");
    } finally {
      undoInFlightRef.current = false;
    }
  }

  return (
    <section aria-labelledby="attendees-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2
            id="attendees-heading"
            className="text-lg font-bold text-foreground sm:text-xl"
          >
            Attendees
          </h2>
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            {registeredAttendeeCount}
          </span>
        </div>
        <button
          ref={addAttendeeButtonRef}
          type="button"
          onClick={() => {
            setEditingAttendee(null);
            setIsAddDialogOpen(true);
          }}
          className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Add Attendee
        </button>
      </div>

      <EventAttendeeSearch
        userId={userId}
        eventId={eventId}
        onSelect={handleSearchSelection}
      />

      {attendeesQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-card p-5 text-sm text-foreground"
        >
          <span>Could not load event attendees.</span>
          <button
            type="button"
            onClick={() => void attendeesQuery.refetch()}
            className="font-medium text-primary hover:underline"
          >
            Retry
          </button>
        </div>
      ) : attendeesQuery.isPending && attendeePages.length === 0 ? (
        <EventAttendeesLoading />
      ) : totalItems === 0 ? (
        <EventAttendeesEmptyState />
      ) : (
        <>
          {currentPage ? (
            <EventAttendeeTable
              attendees={currentAttendees}
              page={desktopPage}
              totalItems={totalItems}
              totalPages={totalPages}
              isLoadingPage={attendeesQuery.isFetching}
              onPageChange={goToPage}
              checkingInAttendeeId={
                checkInMutation.isPending
                  ? checkInMutation.variables ?? null
                  : null
              }
              onCheckIn={(attendeeId) => void checkIn(attendeeId)}
              undoingAttendeeId={
                undoCheckInMutation.isPending
                  ? undoCheckInMutation.variables ?? null
                  : null
              }
              onUndoCheckIn={requestUndoCheckIn}
              onEdit={openEditDialog}
            />
          ) : (
            <div className="hidden md:block">
              <EventAttendeesLoading />
            </div>
          )}
          <EventAttendeeCards
            attendees={attendees.slice(0, mobileVisibleCount)}
            totalItems={totalItems}
            visibleCount={mobileVisibleCount}
            isLoadingMore={attendeesQuery.isFetching}
            onLoadMore={loadMore}
            checkingInAttendeeId={
              checkInMutation.isPending
                ? checkInMutation.variables ?? null
                : null
            }
            onCheckIn={(attendeeId) => void checkIn(attendeeId)}
            undoingAttendeeId={
              undoCheckInMutation.isPending
                ? undoCheckInMutation.variables ?? null
                : null
            }
            onUndoCheckIn={requestUndoCheckIn}
            onEdit={openEditDialog}
          />
        </>
      )}

      {isAddDialogOpen && (
        <AddAttendeeDialog
          userId={userId}
          eventId={eventId}
          onClose={closeAddDialog}
          editingAttendee={editingAttendee ?? undefined}
        />
      )}
      {undoingAttendee && (
        <UndoCheckInDialog
          attendeeName={undoingAttendee.name}
          isUndoing={undoCheckInMutation.isPending}
          onConfirm={() => void undoCheckIn()}
          onClose={() => {
            if (!undoCheckInMutation.isPending) setUndoingAttendee(null);
          }}
        />
      )}
    </section>
  );
}
