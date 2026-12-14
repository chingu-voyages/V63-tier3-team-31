import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EventAttendee } from "../types";
import EventAttendeeTable from "./EventAttendeeTable";

const attendee: EventAttendee = {
  id: "attendee-1",
  eventId: "event-1",
  name: "Alex A Very Long Attendee Name",
  email: "alex.a.very.long.email.address@example.com",
  promotionalSource: "Referral",
  registrationId: "REG-001",
  registeredAt: "2026-12-01T10:00:00.000Z",
  checkedIn: false,
  checkedInAt: null,
};

function renderTable(
  item = attendee,
  onCheckIn = vi.fn(),
  checkingInAttendeeId: string | null = null,
  onUndoCheckIn = vi.fn(),
  undoingAttendeeId: string | null = null,
  onEdit = vi.fn(),
) {
  return {
    onCheckIn,
    onUndoCheckIn,
    onEdit,
    ...render(
      <EventAttendeeTable
        attendees={[item]}
        page={1}
        totalItems={1}
        totalPages={1}
        isLoadingPage={false}
        onPageChange={vi.fn()}
        checkingInAttendeeId={checkingInAttendeeId}
        undoingAttendeeId={undoingAttendeeId}
        onCheckIn={onCheckIn}
        onUndoCheckIn={onUndoCheckIn}
        onEdit={onEdit}
      />,
    ),
  };
}

describe("EventAttendeeTable", () => {
  it("shows source and check-in status, truncates long contact details with titles, and checks in", () => {
    const onCheckIn = vi.fn();
    const nameCell = attendee.name;
    const emailCell = attendee.email!;
    renderTable(attendee, onCheckIn);

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Referral")).toBeInTheDocument();
    expect(screen.getByText("Not checked in")).toBeInTheDocument();
    expect(screen.getByText(nameCell)).toHaveAttribute("title", nameCell);
    expect(screen.getByText(nameCell)).toHaveClass("truncate");
    expect(screen.getByText(emailCell)).toHaveAttribute("title", emailCell);
    expect(screen.getByText(emailCell)).toHaveClass("truncate");

    fireEvent.click(screen.getByRole("button", { name: "Check in Alex A Very Long Attendee Name" }));

    expect(onCheckIn).toHaveBeenCalledWith("attendee-1");
  });

  it("disables the action and reports the status while check-in is pending", () => {
    renderTable(attendee, vi.fn(), attendee.id);

    expect(screen.getByText("Not checked in")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check in Alex A Very Long Attendee Name" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Check in Alex A Very Long Attendee Name" })).toHaveTextContent(
      "Checking in...",
    );
  });

  it("offers an undo action for checked-in attendees", () => {
    const onUndoCheckIn = vi.fn();
    renderTable(
      { ...attendee, checkedIn: true, checkedInAt: "2026-12-01T11:00:00.000Z" },
      vi.fn(),
      null,
      onUndoCheckIn,
    );

    expect(screen.getByText("Checked in", { selector: "span" })).toBeInTheDocument();
    const undoButton = screen.getByRole("button", {
      name: "Undo check-in for Alex A Very Long Attendee Name",
    });
    expect(undoButton).toHaveTextContent("Undo Check-in");
    fireEvent.click(undoButton);
    expect(onUndoCheckIn).toHaveBeenCalledWith(
      expect.objectContaining({ id: "attendee-1" }),
    );
  });

  it("disables the undo action while an undo request is pending", () => {
    renderTable(
      { ...attendee, checkedIn: true, checkedInAt: "2026-12-01T11:00:00.000Z" },
      vi.fn(),
      null,
      vi.fn(),
      attendee.id,
    );

    expect(screen.getByRole("button", { name: /Undo check-in for/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Undo check-in for/ })).toHaveTextContent(
      "Undoing...",
    );
  });

  it("offers an edit action for the attendee row", () => {
    const onEdit = vi.fn();
    renderTable(attendee, vi.fn(), null, vi.fn(), null, onEdit);

    fireEvent.click(screen.getByRole("button", {
      name: "Edit Alex A Very Long Attendee Name",
    }));
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: "attendee-1" }),
    );
  });
});
