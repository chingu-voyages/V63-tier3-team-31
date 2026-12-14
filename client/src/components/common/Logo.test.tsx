import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Logo from "./Logo";

const mocks = vi.hoisted(() => ({
  user: null as { accountType: string } | null,
}));

vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

function renderLogo() {
  render(
    <MemoryRouter initialEntries={["/events"]}>
      <Logo />
    </MemoryRouter>,
  );

  return screen.getByRole("link", { name: "EventSphere AI home" });
}

beforeEach(() => {
  mocks.user = null;
});

describe("Logo", () => {
  it("links to the landing page when logged out", () => {
    expect(renderLogo()).toHaveAttribute("href", "/");
  });

  it("links to the dashboard when logged in", () => {
    mocks.user = { accountType: "registered" };

    expect(renderLogo()).toHaveAttribute("href", "/dashboard");
  });

  it("links to the dashboard for guest users", () => {
    mocks.user = { accountType: "guest" };

    expect(renderLogo()).toHaveAttribute("href", "/dashboard");
  });
});
