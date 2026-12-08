import { useMutation, useQueryClient } from "@tanstack/react-query";
import { checkInEventAttendee } from "../services/eventDetailsService";

export function useCheckInAttendee(userId: string | null, eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (attendeeId: string) =>
      checkInEventAttendee(eventId, attendeeId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["events", "attendees", userId, eventId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["events", "detail", userId, eventId],
        }),
      ]),
  });
}
