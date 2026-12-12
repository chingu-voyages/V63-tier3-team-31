import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AccountMenu from "./AccountMenu";
import type { User } from "@/features/auth/types";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
}));

vi.mock("@/features/auth/context/AuthContext", () => ({ useAuth: mocks.useAuth }));
vi.mock("@/features/auth/context/SignUpModalContext", () => ({
  useSignUpModal: () => ({ openSignUp: vi.fn(), openLogin: vi.fn() }),
}));

const registered: User = { id: "1", name: "Anna", email: "anna@example.com", accountType: "registered" };
const guest: User = { id: "2", name: null, email: null, accountType: "guest" };

function renderMenu(user: User) {
  mocks.useAuth.mockReturnValue({ user });
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="dashboard" element={<AccountMenu variant="sidebar" />} />
        <Route path="settings" element={<h1>Settings destination</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AccountMenu", () => {
  it.each([
    ["a Registered Host", registered],
    ["a Guest", guest],
  ])("takes %s to Settings", (_label, user) => {
    renderMenu(user);

    fireEvent.click(screen.getByRole("button", { name: /account/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Settings" }));

    expect(screen.getByRole("heading", { name: "Settings destination" })).toBeInTheDocument();
  });
});
