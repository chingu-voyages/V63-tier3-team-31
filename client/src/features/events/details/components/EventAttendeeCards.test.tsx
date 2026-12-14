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
        undoingAttendeeId={null}
        onCheckIn={onCheckIn}
        onUndoCheckIn={vi.fn()}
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

  it("offers an undo check-in action for an attendee who is checked in", () => {
    const onUndoCheckIn = vi.fn();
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
        undoingAttendeeId={null}
        onCheckIn={vi.fn()}
        onUndoCheckIn={onUndoCheckIn}
      />,
    );

    expect(screen.getByText("Checked in", { selector: "dd" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Undo check-in for Alex A Very Long Attendee Name",
      }),
    );
    expect(onUndoCheckIn).toHaveBeenCalledWith(
      expect.objectContaining({ id: "attendee-1" }),
    );
  });
});
