import { useMutation, useQueryClient } from "@tanstack/react-query";
import { generateEventAnalytics } from "../services/eventDetailsService";

export function useGenerateEventAnalytics(
  userId: string | null,
  eventId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => generateEventAnalytics(eventId),
    onSuccess: ({ report }) => {
      queryClient.setQueryData(
        ["events", "analytics", "report", userId, eventId],
        { report },
      );
      return queryClient.invalidateQueries({
        queryKey: ["events", "analytics", "report", userId, eventId],
      });
    },
  });
}
