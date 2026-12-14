import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CreateEventModal from "./CreateEventModal";
import { ApiError } from "@/lib/ApiError";

const mocks = vi.hoisted(() => ({
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  showMessage: vi.fn(),
  refreshUser: vi.fn(),
  canLoadImage: vi.fn(),
}));

vi.mock("../services/eventService", () => ({ createEvent: mocks.createEvent }));
vi.mock("../details/hooks/useUpdateEvent", () => ({
  useUpdateEvent: () => ({
    mutateAsync: mocks.updateEvent,
    isPending: false,
  }),
}));
vi.mock("@/lib/showMessage", () => ({ showMessage: mocks.showMessage }));
vi.mock("../validation/imageProbe", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../validation/imageProbe")>()),
  canLoadImage: mocks.canLoadImage,
}));
vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({ refreshUser: mocks.refreshUser }),
}));

const REQUIRED = "This is a required field";
const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i + 1}`).join(" ");

const event = {
  id: "event-1",
  userId: "user-1",
  name: "Launch party",
  description: "Celebrating our launch.",
  venue: "Town Hall",
  eventType: "physical" as const,
  startAt: "2026-12-10T18:00:00.000Z",
  endAt: "2026-12-11T01:00:00.000Z",
  expectedAttendance: 120,
  ticketPrice: "15.50",
  currency: "USD",
  registrationLink: "https://example.com/register",
  imageUrl: "https://example.com/launch.png",
  isCancelled: false,
  status: "upcoming" as const,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  registeredAttendeeCount: 6,
  confirmedCheckInCount: 2,
  ticketRevenue: "75.00",
};

function renderModal(editEvent?: typeof event) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <CreateEventModal onClose={onClose} event={editEvent} />
    </QueryClientProvider>,
  );
  return { onClose, invalidateQueries };
}

function field(label: RegExp) {
  return screen.getByLabelText(label) as HTMLInputElement;
}

function type(label: RegExp, value: string) {
  fireEvent.change(field(label), { target: { value } });
}

function fillValidForm() {
  type(/event name/i, "Launch party");
  type(/event venue/i, "Town Hall");
  type(/event date/i, "2026-12-10");
  type(/start time/i, "18:00");
  type(/end time/i, "21:00");
  type(/expected attendees/i, "120");
  type(/ticket price/i, "15.50");
  type(/event description/i, "Celebrating our launch.");
  type(/event image url/i, "https://example.com/launch.png");
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Create Event" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canLoadImage.mockResolvedValue(true);
});

describe("CreateEventModal", () => {
  it("labels every field and marks all but the registration link and image as required", () => {
    renderModal();

    const required = [
      /event name/i,
      /event venue/i,
      /event date/i,
      /start time/i,
      /end time/i,
      /expected attendees/i,
      /ticket price/i,
      /event type/i,
      /event description/i,
    ];
    for (const label of required) {
      expect(field(label)).toHaveAttribute("aria-required", "true");
    }
    expect(field(/registration link/i)).toHaveAttribute("aria-required", "false");
    expect(field(/event image url/i)).toHaveAttribute("aria-required", "false");
    expect(screen.getAllByText("(optional)")).toHaveLength(2);
  });

  it("labels the date and time fields as UTC", () => {
    renderModal();

    expect(screen.getByLabelText(/event date \(utc\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/start time \(utc\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end time \(utc\)/i)).toBeInTheDocument();
  });

  it("offers physical and virtual event types, and no status field", () => {
    renderModal();

    const options = Array.from(field(/event type/i).querySelectorAll("option"));
    expect(options.map((o) => o.textContent)).toEqual(["Physical", "Virtual"]);
    expect(field(/event type/i)).toHaveValue("physical");
    expect(screen.queryByLabelText(/event status/i)).not.toBeInTheDocument();
  });

  it("makes the venue optional for a virtual event", () => {
    renderModal();

    type(/event type/i, "virtual");

    expect(field(/event venue/i)).toHaveAttribute("aria-required", "false");
  });

  it("shows 'This is a required field' next to each blank field and does not submit", () => {
    renderModal();

    submit();

    expect(screen.getAllByText(REQUIRED)).toHaveLength(8);
    expect(field(/event name/i)).toHaveAttribute("aria-invalid", "true");
    expect(field(/event name/i)).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent(/fix the highlighted fields/i);
    expect(mocks.createEvent).not.toHaveBeenCalled();
  });

  it("removes a field's error as soon as it is corrected", () => {
    renderModal();
    submit();

    type(/event venue/i, "Town Hall");

    expect(field(/event venue/i)).toHaveAttribute("aria-invalid", "false");
    expect(screen.getAllByText(REQUIRED)).toHaveLength(7);
  });

  it("highlights the words past the limit in red and blocks submission", () => {
    renderModal();
    fillValidForm();

    type(/event name/i, words(52));

    const highlight = screen.getByTestId(`${field(/event name/i).id}-highlight`);
    expect(highlight.querySelector("mark")).toHaveTextContent("w51 w52");
    expect(screen.getByText("52/50 words")).toBeInTheDocument();
    expect(
      screen.getByText("Please shorten this to 50 words or fewer (currently 52)"),
    ).toBeInTheDocument();

    submit();
    expect(mocks.createEvent).not.toHaveBeenCalled();

    type(/event name/i, words(50));
    expect(highlight.querySelector("mark")).toBeNull();
    expect(screen.queryByText(/shorten this/i)).not.toBeInTheDocument();
  });

  it("asks for a complete registration link when it lacks http:// or https://", () => {
    renderModal();

    type(/registration link/i, "example.com/register");
    fireEvent.blur(field(/registration link/i));

    expect(
      screen.getByText("Please enter a complete URL starting with http:// or https://"),
    ).toBeInTheDocument();

    type(/registration link/i, "https://example.com/register");
    expect(screen.queryByText(/complete URL/i)).not.toBeInTheDocument();
  });

  it("creates the event without an image", async () => {
    mocks.createEvent.mockResolvedValue({ event: { id: "event-1" } });
    const { onClose } = renderModal();
    fillValidForm();
    type(/event image url/i, "");

    submit();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mocks.canLoadImage).not.toHaveBeenCalled();
    expect(mocks.createEvent.mock.calls[0][0]).toMatchObject({ imageUrl: null });
  });

  it("creates the event, shows a success toast, refreshes the dashboard and closes", async () => {
    mocks.createEvent.mockResolvedValue({ event: { id: "event-1" } });
    const { onClose, invalidateQueries } = renderModal();
    fillValidForm();

    submit();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mocks.createEvent.mock.calls[0][0]).toEqual({
      name: "Launch party",
      eventType: "physical",
      venue: "Town Hall",
      startAt: "2026-12-10T18:00:00.000Z",
      endAt: "2026-12-10T21:00:00.000Z",
      expectedAttendance: 120,
      ticketPrice: "15.50",
      description: "Celebrating our launch.",
      imageUrl: "https://example.com/launch.png",
    });
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "success",
      "Event created successfully",
      "create-event-success",
    );
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
  });

  it("prefills the shared form and updates the event", async () => {
    mocks.updateEvent.mockResolvedValue({ event });
    const { onClose } = renderModal(event);

    expect(screen.getByRole("heading", { name: "Edit Event" })).toBeInTheDocument();
    expect(field(/event name/i)).toHaveValue("Launch party");
    expect(field(/event type/i)).toHaveValue("physical");
    expect(field(/event venue/i)).toHaveValue("Town Hall");
    // The form shows the event's times in UTC.
    expect(field(/event date/i)).toHaveValue("2026-12-10");
    expect(field(/end date/i)).toHaveValue("2026-12-11");
    expect(field(/start time/i)).toHaveValue("18:00");
    expect(field(/end time/i)).toHaveValue("01:00");

    type(/event name/i, "Updated launch party");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mocks.updateEvent).toHaveBeenCalledWith({
      eventId: event.id,
      userId: event.userId,
      payload: expect.objectContaining({
        name: "Updated launch party",
        eventType: "physical",
        venue: "Town Hall",
        endAt: event.endAt,
      }),
    });
    expect(mocks.createEvent).not.toHaveBeenCalled();
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "success",
      "Event updated successfully",
      "edit-event-success",
    );
  });

  it("closes without submitting an unchanged event", () => {
    const { onClose } = renderModal(event);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(mocks.updateEvent).not.toHaveBeenCalled();
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "info",
      "No changes have been made",
      "edit-event-info",
    );
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("keeps the edit form open and preserves values after a connection error", async () => {
    mocks.updateEvent.mockRejectedValue(new ApiError("Connection lost"));
    const { onClose } = renderModal(event);
    type(/event name/i, "Changed name");

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Connection lost. Please try again",
    );
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "error",
      "Connection lost. Please try again",
      "edit-event-error",
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(field(/event name/i)).toHaveValue("Changed name");
  });

  it("rejects an image link without an image file extension, like a web page", async () => {
    renderModal();
    fillValidForm();
    type(/event image url/i, "https://example.com/events/oracle-cloudworld-2023/");

    submit();

    expect(
      await screen.findByText(/must point to an image file ending in \.jpg/),
    ).toBeInTheDocument();
    expect(field(/event image url/i)).toHaveAttribute("aria-invalid", "true");
    expect(mocks.canLoadImage).not.toHaveBeenCalled();
    expect(mocks.createEvent).not.toHaveBeenCalled();
  });

  it("rejects an image file link that doesn't load", async () => {
    mocks.canLoadImage.mockResolvedValue(false);
    renderModal();
    fillValidForm();
    type(/event image url/i, "https://example.com/deleted-photo.jpg");

    submit();

    expect(await screen.findByText(/This link doesn't load an image/)).toBeInTheDocument();
    expect(mocks.canLoadImage).toHaveBeenCalledWith("https://example.com/deleted-photo.jpg");
    expect(mocks.createEvent).not.toHaveBeenCalled();
  });

  it("shows 'Connection lost. Please try again' when the connection drops", async () => {
    mocks.createEvent.mockRejectedValue(new ApiError("Connection lost. Please try again"));
    const { onClose } = renderModal();
    fillValidForm();

    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Connection lost. Please try again",
    );
    expect(mocks.showMessage).toHaveBeenCalledWith(
      "error",
      "Connection lost. Please try again",
      "create-event-error",
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(field(/event name/i)).toHaveValue("Launch party");
  });

  it("shows the server's field errors next to the fields", async () => {
    mocks.createEvent.mockRejectedValue(
      new ApiError("Something went wrong. Please try again", 400, {
        error: "Please check the highlighted fields",
        fields: { endAt: "End time must be after the start time" },
      }),
    );
    renderModal();
    fillValidForm();

    submit();

    expect(await screen.findByText("End time must be after the start time")).toBeInTheDocument();
    expect(field(/end time/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("closes and re-checks the session when it has expired", async () => {
    mocks.createEvent.mockRejectedValue(new ApiError("Something went wrong", 401));
    const { onClose } = renderModal();
    fillValidForm();

    submit();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mocks.refreshUser).toHaveBeenCalled();
  });

  it("closes on Cancel and on Escape", () => {
    const { onClose } = renderModal();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.keyDown(window, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
