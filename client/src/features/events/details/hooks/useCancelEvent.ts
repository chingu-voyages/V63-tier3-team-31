import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { EventDetailsResponse } from "../types";
import { cancelEvent } from "../services/eventDetailsService";

interface CancelEventVariables {
  eventId: string;
  userId: string;
}

/** Cancels an Event and refreshes the event, dashboard, and recent activity data. */
export function useCancelEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId }: CancelEventVariables) => cancelEvent(eventId),
    onSuccess: ({ event }, { eventId, userId }) => {
      const detailKey = ["events", "detail", userId, eventId] as const;
      queryClient.setQueryData<EventDetailsResponse>(detailKey, (current) =>
        current ? { ...current, ...event } : current,
      );

      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["events", "list"] }),
        queryClient.invalidateQueries({ queryKey: ["events", "summary"] }),
        queryClient.invalidateQueries({ queryKey: detailKey }),
      ]);
    },
  });
}
