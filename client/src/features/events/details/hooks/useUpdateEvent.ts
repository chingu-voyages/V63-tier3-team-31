import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateEventPayload } from "../../types";
import type { EventDetailsResponse } from "../types";
import { updateEvent } from "../services/eventDetailsService";

interface UpdateEventVariables {
  eventId: string;
  userId: string;
  payload: CreateEventPayload;
}

/** Updates an Event and refreshes the event, dashboard, and recent activity data. */
export function useUpdateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, payload }: UpdateEventVariables) =>
      updateEvent(eventId, payload),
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
