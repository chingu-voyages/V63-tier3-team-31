import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, MapPin, Ticket, Trash2, Users } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";

import DashboardErrorState from "@/features/dashboard/components/DashboardErrorState";
import { formatEventDateRange } from "@/features/dashboard/services/dashboardMappers";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/ApiError";
import { showMessage } from "@/lib/showMessage";
import DeleteEventDialog from "./components/DeleteEventDialog";
import { useDeleteEvent } from "./hooks/useDeleteEvent";
import { useEventDetails } from "./hooks/useEventsQueries";

const statusStyles = {
  ongoing: "bg-status-ongoing-bg text-status-ongoing-text",
  upcoming: "bg-status-upcoming-bg text-status-upcoming-text",
  completed: "bg-status-completed-bg text-status-completed-text",
  cancelled: "bg-status-cancelled-bg text-status-cancelled-text",
} as const;

function BackToEventsLink() {
  return (
    <Link
      to="/events"
      className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ArrowLeft className="size-4" />
      Back to events
    </Link>
  );
}

function EventDetailsLoading() {
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <BackToEventsLink />
      <div
        role="status"
        aria-label="Loading event details"
        className="animate-pulse space-y-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        <div className="space-y-3">
          <div className="h-8 w-2/3 rounded bg-muted" />
          <div className="h-5 w-1/3 rounded bg-muted" />
        </div>
        <div className="h-px bg-border" />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="h-20 rounded bg-muted" />
          <div className="h-20 rounded bg-muted" />
          <div className="h-20 rounded bg-muted" />
          <div className="h-20 rounded bg-muted" />
        </div>
        <span className="sr-only">Loading event details</span>
      </div>
    </div>
  );
}

export default function EventDetails() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const query = useEventDetails(user?.id ?? null, id);
  const isUnauthorized =
    query.error instanceof ApiError && query.error.status === 401;
  const hasHandledUnauthorized = useRef(false);
  const navigate = useNavigate();
  const deleteEvent = useDeleteEvent();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const closeDeleteDialog = useCallback(() => {
    setIsDeleteDialogOpen(false);
    setDeleteError("");
  }, []);

  async function handleConfirmDelete(eventId: string) {
    setDeleteError("");
    try {
      await deleteEvent.mutateAsync(eventId);
      showMessage("success", "Event deleted", "delete-event-success");
      navigate("/events", { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        showMessage("info", "This event was already deleted", "delete-event-error");
        navigate("/events", { replace: true });
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        showMessage("error", "Your session has expired. Please sign in again.", "delete-event-error");
        closeDeleteDialog();
        void refreshUser();
        return;
      }
      // apiFetch throws an ApiError without a status when the request never reached the server.
      setDeleteError(
        error instanceof ApiError && error.status === undefined
          ? "Connection lost. Please try again."
          : "Could not delete the event. Please try again.",
      );
    }
  }

  useEffect(() => {
    if (!isUnauthorized || hasHandledUnauthorized.current) {
      return;
    }

    hasHandledUnauthorized.current = true;
    void refreshUser();
  }, [isUnauthorized, refreshUser]);

  if (query.isPending || isUnauthorized) {
    return <EventDetailsLoading />;
  }

  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <div className="space-y-6 p-4 sm:p-6 lg:p-8">
          <BackToEventsLink />
          <section
            role="alert"
            className="rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm"
          >
            <h1 className="text-2xl font-bold text-foreground">
              Event not found
            </h1>
            <p className="body-regular mt-2 text-muted-foreground">
              This event may have been removed or is no longer available.
            </p>
          </section>
        </div>
      );
    }

    return (
      <div className="space-y-6 p-4 sm:p-6 lg:p-8">
        <BackToEventsLink />
        <DashboardErrorState
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      </div>
    );
  }

  if (!query.data) {
    return <EventDetailsLoading />;
  }

  const event = query.data;
  const statusLabel = event.status[0].toUpperCase() + event.status.slice(1);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <BackToEventsLink />

      <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <header className="space-y-4 border-b border-border bg-primary/5 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="min-w-0 wrap-break-word text-2xl font-bold text-foreground sm:text-3xl">
              {event.name}
            </h1>
            <div className="flex shrink-0 items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-sm font-medium ${statusStyles[event.status]}`}
              >
                {statusLabel}
              </span>
              <button
                type="button"
                onClick={() => setIsDeleteDialogOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-destructive/30 bg-card px-3 text-sm font-medium text-destructive transition hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-destructive/30"
              >
                <Trash2 className="size-4" />
                Delete event
              </button>
            </div>
          </div>
          <p className="flex items-start gap-2 text-muted-foreground">
            <CalendarDays className="mt-0.5 size-5 shrink-0" />
            <span>{formatEventDateRange(event.startAt, event.endAt)}</span>
          </p>
        </header>

        <div className="space-y-8 p-6 sm:p-8">
          {event.description.trim() ? (
            <section aria-labelledby="event-description-heading">
              <h2
                id="event-description-heading"
                className="text-lg font-semibold text-foreground"
              >
                About this event
              </h2>
              <p className="body-regular mt-2 whitespace-pre-wrap text-muted-foreground">
                {event.description}
              </p>
            </section>
          ) : null}

          <dl className="grid gap-6 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <dt className="text-sm text-muted-foreground">Venue</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {event.venue?.trim() || "Venue TBD"}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <dt className="text-sm text-muted-foreground">Event type</dt>
                <dd className="mt-1 font-medium capitalize text-foreground">
                  {event.eventType}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Users className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <dt className="text-sm text-muted-foreground">
                  Expected attendance
                </dt>
                <dd className="mt-1 font-medium text-foreground">
                  {event.expectedAttendance}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Ticket className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <dt className="text-sm text-muted-foreground">Ticket price</dt>
                <dd className="mt-1 font-medium text-foreground">
                  {event.ticketPrice} {event.currency}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </article>

      {isDeleteDialogOpen && (
        <DeleteEventDialog
          eventName={event.name}
          isDeleting={deleteEvent.isPending}
          error={deleteError}
          onConfirm={() => void handleConfirmDelete(event.id)}
          onClose={closeDeleteDialog}
        />
      )}
    </div>
  );
}
