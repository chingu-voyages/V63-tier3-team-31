import type {
  EventResponse,
  PaginationMeta,
} from "@/features/dashboard/types";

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
  registrationId: string;
  registeredAt: string;
  checkedIn: boolean;
  checkedInAt: string | null;
}

export interface EventAttendeesResponse {
  attendees: EventAttendee[];
  pagination: PaginationMeta;
}
