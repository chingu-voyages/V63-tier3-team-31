import { useQuery } from "@tanstack/react-query";
import {
  getEventSummary,
  getOngoingEvents,
  getRecentActivities,
  getUpcomingEvents,
} from "../services/dashboardService";
import {
  mapActivityList,
  mapEvent,
  mapEventList,
  mapSummary,
} from "../services/dashboardMappers";

const dashboardQueryOptions = {
  staleTime: 30_000,
  refetchOnWindowFocus: true,
  retry: 1,
};

export function useDashboardSummary(userId: string | null) {
  return useQuery({
    queryKey: ["dashboard", "summary", userId],
    queryFn: getEventSummary,
    select: mapSummary,
    enabled: Boolean(userId),
    ...dashboardQueryOptions,
  });
}

export function useHappeningNowEvent(userId: string | null) {
  return useQuery({
    queryKey: ["dashboard", "happening-now", userId],
    queryFn: getOngoingEvents,
    select: (response) =>
      response.events.length > 0 ? mapEvent(response.events[0]) : null,
    enabled: Boolean(userId),
    ...dashboardQueryOptions,
  });
}

export function useUpcomingEvents(userId: string | null) {
  return useQuery({
    queryKey: ["dashboard", "upcoming", userId],
    queryFn: getUpcomingEvents,
    select: (response) => mapEventList(response.events),
    enabled: Boolean(userId),
    ...dashboardQueryOptions,
  });
}

export function useRecentActivities(userId: string | null) {
  return useQuery({
    queryKey: ["dashboard", "recent-activities", userId],
    queryFn: getRecentActivities,
    select: (response) => mapActivityList(response.activities),
    enabled: Boolean(userId),
    ...dashboardQueryOptions,
  });
}
