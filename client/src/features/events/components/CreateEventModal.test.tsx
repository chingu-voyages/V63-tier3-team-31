import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CreateEventModal from "./CreateEventModal";
import { ApiError } from "@/lib/ApiError";

const mocks = vi.hoisted(() => ({
  createEvent: vi.fn(),
  showMessage: vi.fn(),
  refreshUser: vi.fn(),
  canLoadImage: vi.fn(),
}));

vi.mock("../services/eventService", () => ({ createEvent: mocks.createEvent }));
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

function renderModal() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <CreateEventModal onClose={onClose} />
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
  it("labels every field and marks all but the registration link as required", () => {
    renderModal();

    const required = [
      /event name/i,
      /event venue/i,
      /event date/i,
      /start time/i,
      /end time/i,
      /expected attendees/i,
      /ticket price/i,
      /event status/i,
      /event description/i,
      /event image url/i,
    ];
    for (const label of required) {
      expect(field(label)).toHaveAttribute("aria-required", "true");
    }
    expect(field(/registration link/i)).toHaveAttribute("aria-required", "false");
    expect(screen.getByText("(optional)")).toBeInTheDocument();
  });

  it("offers the four statuses in a dropdown", () => {
    renderModal();

    const options = Array.from(field(/event status/i).querySelectorAll("option:not([disabled])"));
    expect(options.map((o) => o.textContent)).toEqual([
      "Upcoming",
      "Ongoing",
      "Completed",
      "Cancelled",
    ]);
  });

  it("shows 'This is a required field' next to each blank field and does not submit", () => {
    renderModal();

    submit();

    expect(screen.getAllByText(REQUIRED)).toHaveLength(9);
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
    expect(screen.getAllByText(REQUIRED)).toHaveLength(8);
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

  it("creates the event, shows a success toast, refreshes the dashboard and closes", async () => {
    mocks.createEvent.mockResolvedValue({ event: { id: "event-1" } });
    const { onClose, invalidateQueries } = renderModal();
    fillValidForm();

    submit();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mocks.createEvent.mock.calls[0][0]).toEqual({
      name: "Launch party",
      venue: "Town Hall",
      startAt: new Date("2026-12-10T18:00").toISOString(),
      endAt: new Date("2026-12-10T21:00").toISOString(),
      expectedAttendance: 120,
      ticketPrice: "15.50",
      status: "upcoming",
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
