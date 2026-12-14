import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateAttendeeInput } from "../types";
import { createEventAttendee } from "../services/eventDetailsService";

export function useAddAttendee(userId: string | null, eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateAttendeeInput) =>
      createEventAttendee(eventId, input),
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
