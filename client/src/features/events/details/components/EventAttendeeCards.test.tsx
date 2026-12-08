import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EventAttendee } from "../types";
import EventAttendeeCards from "./EventAttendeeCards";

const attendee: EventAttendee = {
  id: "attendee-1",
  eventId: "event-1",
  name: "Alex A Very Long Attendee Name",
  email: "alex.a.very.long.email.address@example.com",
  promotionalSource: "Social Media",
  registrationId: "REG-001",
  registeredAt: "2026-12-01T10:00:00.000Z",
  checkedIn: false,
  checkedInAt: null,
};

describe("EventAttendeeCards", () => {
  it("shows source and check-in status, truncates names/emails with titles, and checks in", () => {
    const onCheckIn = vi.fn();
    render(
      <EventAttendeeCards
        attendees={[attendee]}
        totalItems={1}
        visibleCount={3}
        isLoadingMore={false}
        onLoadMore={vi.fn()}
        checkingInAttendeeId={null}
        onCheckIn={onCheckIn}
      />,
    );

    expect(screen.getByText("Social Media")).toBeInTheDocument();
    expect(screen.getByText("Not checked in")).toBeInTheDocument();
    expect(screen.getByText(attendee.name)).toHaveAttribute("title", attendee.name);
    expect(screen.getByText(attendee.name)).toHaveClass("truncate");
    expect(screen.getByText(attendee.email!)).toHaveAttribute("title", attendee.email);
    expect(screen.getByText(attendee.email!)).toHaveClass("truncate");

    fireEvent.click(screen.getByRole("button", { name: "Check in Alex A Very Long Attendee Name" }));

    expect(onCheckIn).toHaveBeenCalledWith("attendee-1");
  });

  it("disables the check-in action for an attendee who is already checked in", () => {
    render(
      <EventAttendeeCards
        attendees={[
          {
            ...attendee,
            checkedIn: true,
            checkedInAt: "2026-12-01T11:00:00.000Z",
          },
        ]}
        totalItems={1}
        visibleCount={3}
        isLoadingMore={false}
        onLoadMore={vi.fn()}
        checkingInAttendeeId={null}
        onCheckIn={vi.fn()}
      />,
    );

    expect(screen.getByText("Checked in", { selector: "dd" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Alex A Very Long Attendee Name is checked in",
      }),
    ).toBeDisabled();
  });
});
