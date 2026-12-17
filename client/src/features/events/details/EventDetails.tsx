import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";

import DashboardErrorState from "@/features/dashboard/components/DashboardErrorState";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/ApiError";
import { showMessage } from "@/lib/showMessage";
import BackToEventsLink from "./components/BackToEventsLink";
import EventAttendeesSection from "./components/EventAttendeesSection";
import EventDetailsLoading from "./components/EventDetailsLoading";
import EventMetrics from "./components/EventMetrics";
import EventOverviewCard from "./components/EventOverviewCard";
import CancelEventDialog from "./components/CancelEventDialog";
import DeleteEventDialog from "./components/DeleteEventDialog";
import CreateEventModal from "../components/CreateEventModal";
import { useCancelEvent } from "./hooks/useCancelEvent";
import { useDeleteEvent } from "./hooks/useDeleteEvent";
import {
  useEventAnalytics,
  useEventDetails,
} from "./hooks/useEventDetailsQueries";
import EventAnalyticsActions from "./components/EventAnalyticsActions";

export default function EventDetails() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const query = useEventDetails(user?.id ?? null, id);
  const analyticsQuery = useEventAnalytics(
    user?.accountType === "registered" ? user.id : null,
    id,
  );
  const isUnauthorized =
    query.error instanceof ApiError && query.error.status === 401;
  const hasHandledUnauthorized = useRef(false);
  const navigate = useNavigate();
  const deleteEvent = useDeleteEvent();
  const cancelEvent = useCancelEvent();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const closeCancelDialog = useCallback(() => {
    setIsCancelDialogOpen(false);
    setCancelError("");
  }, []);

  async function handleConfirmCancel(eventId: string, userId: string) {
    setCancelError("");
    try {
      await cancelEvent.mutateAsync({ eventId, userId });
      showMessage("success", "Event cancelled", "cancel-event-success");
      closeCancelDialog();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        showMessage(
          "error",
          "Your session has expired. Please sign in again.",
          "cancel-event-error",
        );
        closeCancelDialog();
        void refreshUser();
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        setCancelError("This event has already ended, so it can't be cancelled.");
        return;
      }
      setCancelError(
        error instanceof ApiError && error.status === undefined
          ? "Connection lost. Please try again."
          : "Could not cancel the event. Please try again.",
      );
    }
  }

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
        showMessage(
          "error",
          "Your session has expired. Please sign in again.",
          "delete-event-error",
        );
        closeDeleteDialog();
        void refreshUser();
        return;
      }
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
  const canCancel =
    event.userId === user?.id &&
    (event.status === "upcoming" || event.status === "ongoing");

  return (
    <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
      <BackToEventsLink />
      <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
        Event Details
      </h1>

      <EventOverviewCard
        key={`event-overview-${event.id}`}
        event={event}
        onEdit={
          event.userId === user?.id
            ? () => setIsEditModalOpen(true)
            : undefined
        }
        onCancel={canCancel ? () => setIsCancelDialogOpen(true) : undefined}
        onDelete={() => setIsDeleteDialogOpen(true)}
      />
      <EventMetrics event={event} />
      {user?.accountType === "registered" && (
        <EventAnalyticsActions
          userId={user.id}
          eventId={event.id}
          reportResponse={analyticsQuery.data}
        />
      )}
      <EventAttendeesSection
        key={`event-attendees-${event.id}`}
        userId={user?.id ?? null}
        eventId={event.id}
        registeredAttendeeCount={event.registeredAttendeeCount}
      />

      {isEditModalOpen && (
        <CreateEventModal
          event={event}
          onClose={() => setIsEditModalOpen(false)}
        />
      )}

      {isCancelDialogOpen && (
        <CancelEventDialog
          eventName={event.name}
          isCancelling={cancelEvent.isPending}
          error={cancelError}
          onConfirm={() => void handleConfirmCancel(event.id, event.userId)}
          onClose={closeCancelDialog}
        />
      )}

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
