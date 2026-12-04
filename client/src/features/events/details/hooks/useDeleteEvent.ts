import { useMutation, useQueryClient, type Query } from "@tanstack/react-query";
import { deleteEvent } from "../services/eventDetailsService";

const isDetailOf = (eventId: string) => (query: Query) =>
  query.queryKey[1] === "detail" && query.queryKey[3] === eventId;

/**
 * Deletes an Event, then refreshes the dashboard and the Event list and summary.
 * The deleted Event's detail query is only marked stale, not refetched: the page showing
 * it is still mounted while this runs, and a refetch would flash "Event not found".
 */
export function useDeleteEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteEvent,
    onSuccess: (_data, eventId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({
          queryKey: ["events"],
          predicate: (query) => query.queryKey[1] !== "detail",
        }),
        queryClient.invalidateQueries({
          queryKey: ["events", "detail"],
          predicate: isDetailOf(eventId),
          refetchType: "none",
        }),
      ]),
  });
}
