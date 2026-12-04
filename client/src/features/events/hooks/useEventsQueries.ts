import { skipToken, useQuery } from "@tanstack/react-query";
import { mapSummary } from "@/features/dashboard/services/dashboardMappers";
import {
  getEventSummary,
  getEvents,
  type EventListParams,
} from "../services/eventsService";

const eventsQueryOptions = {
  staleTime: 30_000,
  refetchOnWindowFocus: true,
  retry: 1,
};

export function useEventSummary(userId: string | null) {
  return useQuery({
    queryKey: ["events", "summary", userId],
    queryFn: getEventSummary,
    select: mapSummary,
    enabled: Boolean(userId),
    ...eventsQueryOptions,
  });
}
export function useEventsList(
  userId: string | null,
  params: EventListParams,
) {
  const normalizedParams = {
    ...params,
    search: params.search?.trim() || undefined,
  };

  return useQuery({
    queryKey: ["events", "list", userId, normalizedParams],
    queryFn: userId ? () => getEvents(normalizedParams) : skipToken,
    enabled: Boolean(userId),
    ...eventsQueryOptions,
  });
}
