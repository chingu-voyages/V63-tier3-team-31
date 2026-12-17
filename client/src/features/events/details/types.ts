import type {
  EventResponse,
  PaginationMeta,
} from "@/features/dashboard/types";

export const ATTENDEE_PROMOTIONAL_SOURCES = [
  "Email",
  "Referral",
  "Website",
  "Social Media",
] as const;

export type AttendeePromotionalSource =
  (typeof ATTENDEE_PROMOTIONAL_SOURCES)[number];

export interface EventDetailsResponse extends EventResponse {
  registeredAttendeeCount: number;
  confirmedCheckInCount: number;
  ticketRevenue: string;
}

export interface EventAttendee {
  id: string;
  eventId: string;
  name: string;
  email: string | null;
  promotionalSource: AttendeePromotionalSource | null;
  registrationId: string;
  registeredAt: string;
  checkedIn: boolean;
  checkedInAt: string | null;
}

export interface AttendeeSuggestion {
  id: string;
  name: string;
}

export interface CreateAttendeeInput {
  name: string;
  email: string;
  promotionalSource: AttendeePromotionalSource | null;
}

export type EditAttendeeInput = CreateAttendeeInput;

export interface EventAttendeesResponse {
  attendees: EventAttendee[];
  pagination: PaginationMeta;
}

export interface EventAnalyticsReportMetrics {
  event: {
    id: string;
    name: string;
    startAt: string;
    endAt: string;
    currency: string;
    ticketPrice?: string;
  };
  registeredAttendees: number;
  expectedAttendees: number;
  checkedInAttendees: number;
  attendanceRate: number | null;
  noShowRate: number | null;
  noShowRateFinalized: boolean;
  averageCheckInTime: string | null;
  ticketRevenue?: string | null;
  demographics?: {
    ageRange?: string | null;
    location?: string | null;
    occupation?: string | null;
  } | null;
  promotionalSourceBreakdown: Array<{
    source: string;
    attendeeCount: number;
    percentage: number | null;
  }>;
}

export interface EventAnalyticsReport {
  id: string;
  userId: string;
  eventId: string;
  generatedAt: string;
  metrics: EventAnalyticsReportMetrics;
  summary: string;
  insights: string[];
  recommendations: string[];
}
