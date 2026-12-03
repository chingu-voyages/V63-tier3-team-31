import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createEvent } from "../services/eventService";

/** Creates an Event, then refreshes the dashboard so it shows up in the Event list. */
export function useCreateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createEvent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
  });
}
