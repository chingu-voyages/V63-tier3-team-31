import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EventImage from "./EventImage";

describe("EventImage", () => {
  it("shows a pulsing skeleton while the image loads, then the image", () => {
    const { container } = render(<EventImage src="https://example.com/a.png" alt="Launch" />);

    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();

    fireEvent.load(screen.getByAltText("Launch"));

    expect(container.querySelector(".animate-pulse")).not.toBeInTheDocument();
    expect(screen.getByAltText("Launch")).toHaveClass("opacity-100");
  });

  it("shows a placeholder when the link doesn't load as an image", () => {
    render(<EventImage src="https://example.com/a-web-page/" alt="Launch" />);

    fireEvent.error(screen.getByAltText("Launch"));

    expect(screen.queryByAltText("Launch")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "No event image" })).toBeInTheDocument();
    expect(screen.getByText("Image unavailable")).toBeInTheDocument();
  });

  it("shows the placeholder when the event has no image", () => {
    render(<EventImage alt="Launch" />);

    expect(screen.getByRole("img", { name: "No event image" })).toBeInTheDocument();
  });
});
