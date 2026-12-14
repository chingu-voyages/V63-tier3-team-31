import { skipToken, useQuery } from "@tanstack/react-query";
import {
  getEventAttendees,
  getEventById,
} from "../services/eventDetailsService";

const eventDetailsQueryOptions = {
  staleTime: 30_000,
  refetchOnWindowFocus: true,
  retry: 1,
};

export function useEventDetails(
  userId: string | null,
  eventId: string | undefined,
) {
  return useQuery({
    queryKey: ["events", "detail", userId, eventId],
    queryFn:
      userId && eventId ? () => getEventById(eventId) : skipToken,
    enabled: Boolean(userId && eventId),
    ...eventDetailsQueryOptions,
  });
}

export function useEventAttendees(
  userId: string | null,
  eventId: string | undefined,
  page = 1,
  attendeeId?: string | null,
) {
  const queryKey = [
    "events",
    "attendees",
    userId,
    eventId,
    page,
    ...(attendeeId ? [attendeeId] : []),
  ];

  return useQuery({
    queryKey,
    queryFn:
      userId && eventId
        ? () =>
            attendeeId
              ? getEventAttendees(eventId, page, 6, attendeeId)
              : getEventAttendees(eventId, page)
        : skipToken,
    enabled: Boolean(userId && eventId),
    ...eventDetailsQueryOptions,
  });
}
