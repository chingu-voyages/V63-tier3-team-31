import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/ApiError";
import type {
  EventAttendeesResponse,
  EventDetailsResponse,
} from "../types";
import { undoCheckInEventAttendee } from "../services/eventDetailsService";

export function useUndoCheckInAttendee(
  userId: string | null,
  eventId: string,
) {
  const queryClient = useQueryClient();
  const attendeesKey = ["events", "attendees", userId, eventId] as const;
  const eventKey = ["events", "detail", userId, eventId] as const;

  async function reconcile(userIdForRequest: string | null, eventIdForRequest: string) {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["events", "attendees", userIdForRequest, eventIdForRequest],
      }),
      queryClient.invalidateQueries({
        queryKey: ["events", "detail", userIdForRequest, eventIdForRequest],
      }),
    ]);
  }

  return useMutation({
    mutationFn: (attendeeId: string) =>
      undoCheckInEventAttendee(eventId, attendeeId),
    onSuccess: ({ attendee }, attendeeId) => {
      let wasCheckedIn = false;

      queryClient.setQueriesData<EventAttendeesResponse>(
        { queryKey: attendeesKey },
        (current) => {
          if (!current) return current;

          let foundAttendee = false;
          const updatedAttendees = current.attendees.map((currentAttendee) => {
            if (currentAttendee.id !== attendeeId) return currentAttendee;

            foundAttendee = true;
            wasCheckedIn ||= currentAttendee.checkedIn;
            return { ...currentAttendee, ...attendee };
          });

          return foundAttendee
            ? { ...current, attendees: updatedAttendees }
            : current;
        },
      );

      if (wasCheckedIn) {
        queryClient.setQueryData<EventDetailsResponse>(eventKey, (current) =>
          current
            ? {
                ...current,
                confirmedCheckInCount: Math.max(
                  0,
                  current.confirmedCheckInCount - 1,
                ),
              }
            : current,
        );
      }

      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: attendeesKey,
          refetchType: "none",
        }),
        queryClient.invalidateQueries({
          queryKey: eventKey,
          refetchType: "none",
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        return reconcile(userId, eventId);
      }
    },
  });
}
