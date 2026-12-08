import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import EventAttendeeSearch from "./EventAttendeeSearch";

const mocks = vi.hoisted(() => ({
  suggestionsQuery: {
    data: { suggestions: [{ id: "attendee-1", name: "José Alvarez" }] },
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  },
}));

vi.mock("../hooks/useAttendeeSuggestions", () => ({
  useAttendeeSuggestions: () => mocks.suggestionsQuery,
}));

describe("EventAttendeeSearch", () => {
  beforeEach(() => {
    mocks.suggestionsQuery = {
      data: { suggestions: [{ id: "attendee-1", name: "José Alvarez" }] },
      isPending: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    };
  });

  it("offers selectable suggestions and caps search input at 100 characters", async () => {
    const onSelect = vi.fn();
    render(
      <EventAttendeeSearch
        userId="user-1"
        eventId="event-1"
        onSelect={onSelect}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Search attendees" });

    expect(input).toHaveAttribute("maxLength", "100");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "  jose  " } });
    const suggestion = await screen.findByRole("option", {
      name: "José Alvarez",
    });
    fireEvent.click(suggestion);

    expect(onSelect).toHaveBeenCalledWith({
      id: "attendee-1",
      name: "José Alvarez",
    });
    expect(input).toHaveValue("José Alvarez");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("allows keyboard selection and shows the no-match message", async () => {
    const onSelect = vi.fn();
    render(
      <EventAttendeeSearch
        userId="user-1"
        eventId="event-1"
        onSelect={onSelect}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Search attendees" });
    fireEvent.change(input, { target: { value: "jose" } });
    await screen.findByRole("option", { name: "José Alvarez" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSelect).toHaveBeenCalledWith({
      id: "attendee-1",
      name: "José Alvarez",
    });

    mocks.suggestionsQuery = {
      data: { suggestions: [] },
      isPending: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    };
    const emptyResult = render(
      <EventAttendeeSearch
        userId="user-1"
        eventId="event-1"
        onSelect={vi.fn()}
      />,
    );
    fireEvent.change(
      screen.getAllByRole("combobox", { name: "Search attendees" })[1],
      { target: { value: "missing" } },
    );

    await waitFor(() =>
      expect(emptyResult.container).toHaveTextContent(
        "No matching results found. Please try a different keyword",
      ),
    );
  });
});
