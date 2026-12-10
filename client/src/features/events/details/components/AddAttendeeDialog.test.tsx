import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/ApiError";
import type { EventAttendee } from "../types";
import AddAttendeeDialog from "./AddAttendeeDialog";

const mocks = vi.hoisted(() => ({
  addMutateAsync: vi.fn(),
  addIsPending: false,
  editMutateAsync: vi.fn(),
  editIsPending: false,
  refreshUser: vi.fn(),
  showMessage: vi.fn(),
}));

vi.mock("../hooks/useAddAttendee", () => ({
  useAddAttendee: () => ({
    mutateAsync: mocks.addMutateAsync,
    isPending: mocks.addIsPending,
  }),
}));

vi.mock("../hooks/useEditAttendee", () => ({
  useEditAttendee: () => ({
    mutateAsync: mocks.editMutateAsync,
    isPending: mocks.editIsPending,
  }),
}));

vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({ refreshUser: mocks.refreshUser }),
}));

vi.mock("@/lib/showMessage", () => ({
  showMessage: mocks.showMessage,
}));

function renderDialog(onClose = vi.fn(), editingAttendee?: EventAttendee) {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <AddAttendeeDialog
        userId="user-1"
        eventId="event-1"
        onClose={onClose}
        editingAttendee={editingAttendee}
      />
    </QueryClientProvider>,
  );
  return onClose;
}

function fillRequiredFields() {
  fireEvent.change(screen.getByRole("textbox", { name: /Name/ }), {
    target: { value: "Alex Guest" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: /Email address/ }), {
    target: { value: "alex@example.com" },
  });
}

describe("AddAttendeeDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.addIsPending = false;
    mocks.editIsPending = false;
  });

  it("shows inline required and email validation errors", () => {
    renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Add Attendee" }));

    expect(screen.getAllByText("This is a required field")).toHaveLength(2);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please fix the highlighted fields before submitting.",
    );

    fireEvent.change(screen.getByRole("textbox", { name: /Name/ }), {
      target: { value: "Alex Guest" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: /Email address/ }), {
      target: { value: "invalid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Attendee" }));

    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
  });

  it("submits valid details, notifies success, and closes", async () => {
    mocks.addMutateAsync.mockResolvedValue({ attendee: {} });
    const onClose = renderDialog();
    fillRequiredFields();
    fireEvent.change(
      screen.getByRole("combobox", { name: /Promotional source/ }),
      {
      target: { value: "Referral" },
      },
    );

    fireEvent.click(screen.getByRole("button", { name: "Add Attendee" }));

    await waitFor(() => {
      expect(mocks.addMutateAsync).toHaveBeenCalledWith({
        name: "Alex Guest",
        email: "alex@example.com",
        promotionalSource: "Referral",
      });
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "success",
      "Attendee added successfully",
      "add-attendee-success",
    );
  });

  it("prefills edit mode and submits trimmed attendee details", async () => {
    mocks.editMutateAsync.mockResolvedValue({
      message: "Attendee updated successfully",
      attendee: {},
    });
    const attendee: EventAttendee = {
      id: "attendee-1",
      eventId: "event-1",
      name: "Alex Guest",
      email: "alex@example.com",
      promotionalSource: "Referral",
      registrationId: "REG-001",
      registeredAt: "2026-12-01T10:00:00.000Z",
      checkedIn: true,
      checkedInAt: "2026-12-01T11:00:00.000Z",
    };
    const onClose = vi.fn();
    renderDialog(onClose, attendee);

    expect(screen.getByRole("heading", { name: "Edit Attendee" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Name/ })).toHaveValue("Alex Guest");
    expect(screen.getByRole("textbox", { name: /Email address/ })).toHaveValue(
      "alex@example.com",
    );
    expect(screen.getByRole("combobox", { name: /Promotional source/ })).toHaveValue(
      "Referral",
    );

    fireEvent.change(screen.getByRole("textbox", { name: /Name/ }), {
      target: { value: "  Jordan Smith  " },
    });
    fireEvent.change(screen.getByRole("textbox", { name: /Email address/ }), {
      target: { value: "  JORDAN@example.com " },
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: /Promotional source/ }),
      { target: { value: "" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(mocks.editMutateAsync).toHaveBeenCalledWith({
        attendeeId: "attendee-1",
        input: {
          name: "Jordan Smith",
          email: "jordan@example.com",
          promotionalSource: null,
        },
      });
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "success",
      "Attendee updated successfully",
      "edit-attendee-success",
    );
  });

  it("shows the duplicate-registration response inline", async () => {
    mocks.addMutateAsync.mockRejectedValue(
      new ApiError(
        "Something went wrong. Please try again",
        409,
        { error: "This attendee has been registered for the event" },
      ),
    );
    renderDialog();
    fillRequiredFields();

    fireEvent.click(screen.getByRole("button", { name: "Add Attendee" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This attendee has been registered for the event",
    );
    expect(mocks.showMessage).not.toHaveBeenCalled();
  });

  it.each([
    [
      "connection failures",
      new ApiError("Connection lost. Please try again"),
      "Connection lost. Please try again",
    ],
    [
      "server failures",
      new ApiError("Something went wrong. Please try again", 500),
      "Something went wrong. Please try again",
    ],
  ])("shows the specified toast for %s", async (_label, error, message) => {
    mocks.addMutateAsync.mockRejectedValue(error);
    renderDialog();
    fillRequiredFields();

    fireEvent.click(screen.getByRole("button", { name: "Add Attendee" }));

    await waitFor(() =>
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "error",
        message,
        "add-attendee-error",
      ),
    );
  });
});
