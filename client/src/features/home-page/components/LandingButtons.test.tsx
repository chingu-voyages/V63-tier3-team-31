import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AccountSection from "./AccountSection";
import CTASection from "./CTASection";

const mocks = vi.hoisted(() => ({
  openSignUp: vi.fn(),
  openLogin: vi.fn(),
  handleGuestLogin: vi.fn(),
}));

vi.mock("@/features/auth/context/SignUpModalContext", () => ({
  useSignUpModal: () => ({
    openSignUp: mocks.openSignUp,
    openLogin: mocks.openLogin,
    handleGuestLogin: mocks.handleGuestLogin,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.handleGuestLogin.mockResolvedValue(undefined);
});

describe("CTASection", () => {
  it("opens the login form from Get Started", () => {
    render(<CTASection />);

    fireEvent.click(screen.getByRole("button", { name: "Get Started" }));

    expect(mocks.openLogin).toHaveBeenCalledTimes(1);
  });
});

describe("AccountSection", () => {
  it("starts a guest session from Continue as Guest", () => {
    render(<AccountSection />);

    fireEvent.click(screen.getByRole("button", { name: "Continue as Guest" }));

    expect(mocks.handleGuestLogin).toHaveBeenCalledTimes(1);
    expect(mocks.openSignUp).not.toHaveBeenCalled();
  });

  it("opens the sign-up form from Create Free Account", () => {
    render(<AccountSection />);

    fireEvent.click(screen.getByRole("button", { name: "Create Free Account" }));

    expect(mocks.openSignUp).toHaveBeenCalledTimes(1);
    expect(mocks.handleGuestLogin).not.toHaveBeenCalled();
  });
});
