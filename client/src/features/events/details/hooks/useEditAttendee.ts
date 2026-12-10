import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  EditAttendeeInput,
  EventAttendeesResponse,
} from "../types";
import { editEventAttendee } from "../services/eventDetailsService";

export function useEditAttendee(
  userId: string | null,
  eventId: string,
) {
  const queryClient = useQueryClient();
  const attendeesKey = ["events", "attendees", userId, eventId] as const;

  return useMutation({
    mutationFn: ({
      attendeeId,
      input,
    }: {
      attendeeId: string;
      input: EditAttendeeInput;
    }) => editEventAttendee(eventId, attendeeId, input),
    onSuccess: ({ attendee }, { attendeeId }) => {
      queryClient.setQueriesData<EventAttendeesResponse>(
        { queryKey: attendeesKey },
        (current) => {
          if (!current) return current;
          let foundAttendee = false;
          const updatedAttendees = current.attendees.map((currentAttendee) => {
            if (currentAttendee.id !== attendeeId) return currentAttendee;
            foundAttendee = true;
            return { ...currentAttendee, ...attendee };
          });
          return foundAttendee
            ? { ...current, attendees: updatedAttendees }
            : current;
        },
      );

      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: attendeesKey,
          refetchType: "none",
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });
}
