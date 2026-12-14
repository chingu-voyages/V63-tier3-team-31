import { skipToken, useQuery } from "@tanstack/react-query";
import { searchEventAttendeeNames } from "../services/eventDetailsService";

export function useAttendeeSuggestions(
  userId: string | null,
  eventId: string | undefined,
  query: string,
) {
  const searchTerm = query.trim();

  return useQuery({
    queryKey: ["events", "attendeeSuggestions", userId, eventId, searchTerm],
    queryFn:
      userId && eventId && searchTerm
        ? () => searchEventAttendeeNames(eventId, searchTerm)
        : skipToken,
    enabled: Boolean(userId && eventId && searchTerm),
    staleTime: 30_000,
    retry: 1,
  });
}
