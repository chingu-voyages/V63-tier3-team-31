import type { DashboardData } from "../types";

export const mockDashboardData: DashboardData = {
  summary: {
    totalEvents: 5,
    ongoing: 1,
    upcoming: 2,
    completed: 2,
  },
  happeningNow: {
    id: "event-1",
    title: "Design Systems Meetup",
    dateTimeLabel: "Today 6:00 PM to 9:00 PM",
    venue: "Brooklyn Studio",
    status: "ongoing"
  },
  upcomingEvents: [
    {
      id: "event-2",
      title: "Community Hack Night",
      dateTimeLabel: "Nov 28, 5:00 PM to 10:00 PM",
      venue: "Tech Hub Austin",
      status: "upcoming",
      imageUrl:
        "https://images.unsplash.com/photo-1511578314322-379afb476865?q=80&w=1200&auto=format&fit=crop",
    },
    {
      id: "event-3",
      title: "Product Launch Party",
      dateTimeLabel: "Dec 5, 7:00 PM to 11:00 PM",
      venue: "The Grand Hall, Chicago",
      status: "upcoming",
      imageUrl:
        "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=1200&auto=format&fit=crop",
    },
  ],
  recentActivity: [
    {
      id: "a1",
      type: "checked_in",
      text: "Priya Nair checked in",
      timeLabel: "6:42 PM",
    },
    {
      id: "a2",
      type: "checked_in",
      text: "Daniel Okafor checked in",
      timeLabel: "6:38 PM",
    },
    {
      id: "a3",
      type: "attendee_added",
      text: "Sofia Martinez added as attendee",
      timeLabel: "5:10 PM",
    },
    {
      id: "a4",
      type: "status_changed",
      text: "Event status changed to Ongoing",
      timeLabel: "5:55 PM",
    },
    {
      id: "a5",
      type: "event_created",
      text: "Community Hack Night created",
      timeLabel: "Yesterday",
    },
  ],
};