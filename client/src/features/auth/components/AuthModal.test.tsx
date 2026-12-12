import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AuthModal, { type AuthMode } from "./AuthModal";
import { ApiError } from "@/lib/ApiError";

const mocks = vi.hoisted(() => ({
  showApiError: vi.fn(),
  onSignUp: vi.fn(),
  onLogin: vi.fn(),
  onClose: vi.fn(),
  onContinueAsGuest: vi.fn(),
}));

vi.mock("@/lib/showMessage", () => ({ showApiError: mocks.showApiError }));

function Harness({ initialMode, isGuest }: { initialMode: AuthMode; isGuest: boolean }) {
  const [mode, setMode] = useState(initialMode);
  return (
    <AuthModal
      isOpen
      mode={mode}
      isGuest={isGuest}
      onModeChange={setMode}
      onClose={mocks.onClose}
      onSignUp={mocks.onSignUp}
      onLogin={mocks.onLogin}
      onContinueAsGuest={mocks.onContinueAsGuest}
    />
  );
}

function renderModal(initialMode: AuthMode = "signup", isGuest = false) {
  render(<Harness initialMode={initialMode} isGuest={isGuest} />);
}

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AuthModal", () => {
  it("signs up with trimmed email and name", async () => {
    mocks.onSignUp.mockResolvedValue(undefined);
    renderModal("signup");

    fill(/^name/i, " Anna ");
    fill(/^email/i, " anna@example.com ");
    fill(/^password/i, "long enough");
    fill(/^confirm password/i, "long enough");
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    await waitFor(() =>
      expect(mocks.onSignUp).toHaveBeenCalledWith({
        email: "anna@example.com",
        password: "long enough",
        name: "Anna",
      }),
    );
  });

  it("checks required fields and password length before calling the server", () => {
    renderModal("signup");

    fill(/^password/i, "short");
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(mocks.onSignUp).not.toHaveBeenCalled();
  });

  it("shows the server's field error when the email is taken", async () => {
    mocks.onSignUp.mockRejectedValue(
      new ApiError("Something went wrong", 409, {
        error: "An account with this email already exists",
        fields: { email: "An account with this email already exists. Log in instead." },
      }),
    );
    renderModal("signup");

    fill(/^email/i, "anna@example.com");
    fill(/^password/i, "long enough");
    fill(/^confirm password/i, "long enough");
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    expect(await screen.findByText(/Log in instead/)).toBeInTheDocument();
  });

  it("blocks sign-up when the two passwords differ", () => {
    renderModal("signup");

    fill(/^email/i, "anna@example.com");
    fill(/^password/i, "long enough");
    fill(/^confirm password/i, "long enuogh");
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    expect(screen.getByText("Passwords do not match")).toBeInTheDocument();
    expect(mocks.onSignUp).not.toHaveBeenCalled();
  });

  it("lets users paste into both password fields", () => {
    renderModal("signup");

    for (const label of [/^password/i, /^confirm password/i]) {
      const pasteAllowed = fireEvent.paste(screen.getByLabelText(label));
      expect(pasteAllowed).toBe(true);
    }
  });

  it("asks for the password confirmation only when signing up", () => {
    renderModal("login");

    expect(screen.queryByLabelText(/^confirm password/i)).not.toBeInTheDocument();
  });

  it("logs in and shows the server's message on bad credentials", async () => {
    mocks.onLogin.mockRejectedValue(
      new ApiError("Something went wrong", 401, { error: "Invalid email or password" }),
    );
    renderModal("login");

    fill(/^email/i, "anna@example.com");
    fill(/^password/i, "nope");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(mocks.onLogin).toHaveBeenCalledWith({ email: "anna@example.com", password: "nope" });
  });

  it("switches between sign-up and log-in, keeping the email", () => {
    renderModal("signup");
    fill(/^email/i, "anna@example.com");

    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^name/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^email/i)).toHaveValue("anna@example.com");
  });

  it("tells a Guest their data will be kept and hides Continue as Guest", () => {
    renderModal("signup", true);

    expect(screen.getByRole("heading", { name: "Save your guest work" })).toBeInTheDocument();
    expect(screen.getByText(/keep your events and attendees/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue as Guest" })).not.toBeInTheDocument();
  });
});
