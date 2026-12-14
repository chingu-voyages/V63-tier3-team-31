import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Settings from "./Settings";
import { applyTheme } from "@/lib/theme";
import type { User } from "../auth/types";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  updateUser: vi.fn(),
  clearUser: vi.fn(),
  logout: vi.fn(),
  showMessage: vi.fn(),
  showApiError: vi.fn(),
  fetch: vi.fn(),
  resizeImage: vi.fn(),
  openSignUp: vi.fn(),
}));

vi.mock("../auth/context/SignUpModalContext", () => ({
  useSignUpModal: () => ({ openSignUp: mocks.openSignUp, openLogin: vi.fn() }),
}));

// jsdom has no canvas, so the browser-only resize step is stubbed at its module boundary.
vi.mock("./services/resizeImage", () => ({ resizeImage: mocks.resizeImage }));

vi.mock("@/lib/showMessage", () => ({
  showMessage: mocks.showMessage,
  showApiError: mocks.showApiError,
}));

vi.mock("../auth/context/AuthContext", () => ({
  useAuth: mocks.useAuth,
}));

const guest: User = { id: "guest-1", name: null, email: null, accountType: "guest" };

const registeredHost: User = {
  id: "host-1",
  name: "Anna",
  email: "anna@example.com",
  accountType: "registered",
};

function renderSettings(path = "/settings", user: User = registeredHost) {
  mocks.useAuth.mockReturnValue({ user, updateUser: mocks.updateUser, clearUser: mocks.clearUser, logout: mocks.logout });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="settings/:section?" element={<Settings />} />
          <Route path="/" element={<h1>Home page</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** The method, URL and parsed JSON body of the nth fetch call. */
function request(n = 0) {
  const [url, init] = mocks.fetch.mock.calls[n] as [string, RequestInit | undefined];
  return {
    url,
    method: init?.method ?? "GET",
    body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
  };
}

type Handler = (body: unknown) => Response;

/** Answers each request by "METHOD /url"; anything unrouted is a 404. */
function routeFetch(routes: Record<string, Handler>) {
  mocks.fetch.mockImplementation(async (url: string, init?: RequestInit) => {
    const handler = routes[`${init?.method ?? "GET"} ${url}`];
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    return handler ? handler(body) : jsonResponse(404, { error: "Not found" });
  });
}

function calls(method: string, url: string) {
  return mocks.fetch.mock.calls.filter(
    ([u, init]) => u === url && ((init as RequestInit | undefined)?.method ?? "GET") === method,
  );
}

function fill(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
});

describe("Settings page", () => {
  it("opens on the Profile section", () => {
    renderSettings();

    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Profile" })).toBeInTheDocument();
  });

  it("switches sections from the tab list", () => {
    renderSettings();

    fireEvent.click(screen.getByRole("tab", { name: "Appearance" }));

    expect(screen.getByRole("tab", { name: "Appearance" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Appearance" })).toBeInTheDocument();
    expect(screen.queryByRole("tabpanel", { name: "Profile" })).not.toBeInTheDocument();
  });

  it("opens the section named in the URL", () => {
    renderSettings("/settings/security");

    expect(screen.getByRole("tab", { name: "Security" })).toHaveAttribute("aria-selected", "true");
  });

  it("falls back to Profile for an unknown section", () => {
    renderSettings("/settings/nope");

    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("Profile section", () => {
  it("saves a new name", async () => {
    mocks.fetch.mockResolvedValue(jsonResponse(200, { user: { ...registeredHost, name: "Anna Lee" } }));
    renderSettings();

    expect(screen.getByLabelText("Name")).toHaveValue("Anna");
    fill("Name", "  Anna Lee ");
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    await waitFor(() => expect(mocks.showMessage).toHaveBeenCalledWith("success", "Profile updated"));
    expect(request()).toEqual({ url: "/api/account/profile", method: "PATCH", body: { name: "Anna Lee" } });
    expect(mocks.updateUser).toHaveBeenCalledWith({ ...registeredHost, name: "Anna Lee" });
  });

  it("shows the server's field error next to the input", async () => {
    mocks.fetch.mockResolvedValue(
      jsonResponse(400, { error: "Please check the highlighted fields", fields: { name: "Name is required" } }),
    );
    renderSettings();

    fill("Name", "");
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
});

describe("Profile picture", () => {
  const RESIZED = "data:image/webp;base64,UklGRg==";

  it("uploads a resized picture", async () => {
    mocks.resizeImage.mockResolvedValue(RESIZED);
    mocks.fetch.mockResolvedValue(jsonResponse(200, { user: { ...registeredHost, avatarUrl: RESIZED } }));
    renderSettings();

    const file = new File(["png"], "me.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Upload picture"), { target: { files: [file] } });

    await waitFor(() => expect(mocks.showMessage).toHaveBeenCalledWith("success", "Profile picture updated"));
    expect(mocks.resizeImage).toHaveBeenCalledWith(file);
    expect(request()).toEqual({ url: "/api/account/avatar", method: "PUT", body: { image: RESIZED } });
    expect(mocks.updateUser).toHaveBeenCalledWith({ ...registeredHost, avatarUrl: RESIZED });
  });

  it("refuses a file that is not an image", () => {
    renderSettings();

    const file = new File(["%PDF"], "cv.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Upload picture"), { target: { files: [file] } });

    expect(screen.getByText("Choose a PNG, JPEG, WebP or GIF image")).toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("removes the current picture", async () => {
    mocks.fetch.mockResolvedValue(jsonResponse(200, { user: { ...registeredHost, avatarUrl: null } }));
    renderSettings("/settings", { ...registeredHost, avatarUrl: RESIZED });

    expect(screen.getByRole("img", { name: "Profile picture" })).toHaveAttribute("src", RESIZED);
    fireEvent.click(screen.getByRole("button", { name: "Remove picture" }));

    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ ...registeredHost, avatarUrl: null }));
    expect(request()).toMatchObject({ url: "/api/account/avatar", method: "DELETE" });
  });
});

describe("Account section", () => {
  it("changes the email after confirming the password", async () => {
    mocks.fetch.mockResolvedValue(jsonResponse(200, { user: { ...registeredHost, email: "new@example.com" } }));
    renderSettings("/settings/account");

    expect(screen.getByText("anna@example.com")).toBeInTheDocument();
    fill("New email", " new@example.com ");
    fill("Current password", "correct horse battery");
    fireEvent.click(screen.getByRole("button", { name: "Update email" }));

    await waitFor(() => expect(mocks.showMessage).toHaveBeenCalledWith("success", "Email updated"));
    expect(request()).toEqual({
      url: "/api/account/email",
      method: "PATCH",
      body: { email: "new@example.com", currentPassword: "correct horse battery" },
    });
    expect(mocks.updateUser).toHaveBeenCalledWith({ ...registeredHost, email: "new@example.com" });
  });

  it("asks a Guest to sign up instead", () => {
    renderSettings("/settings/account", guest);

    expect(screen.queryByLabelText("New email")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign up to unlock" }));

    expect(mocks.openSignUp).toHaveBeenCalled();
  });
});

describe("Security section: password", () => {
  function fillPasswords(newPassword: string, confirm = newPassword) {
    fill("Current password", "correct horse battery");
    fill("New password", newPassword);
    fill("Confirm new password", confirm);
  }

  it("changes the password and refreshes the device list", async () => {
    routeFetch({
      "GET /api/account/sessions": () => jsonResponse(200, { sessions: [] }),
      "PATCH /api/account/password": () => jsonResponse(204),
    });
    renderSettings("/settings/security");
    await waitFor(() => expect(calls("GET", "/api/account/sessions")).toHaveLength(1));

    fillPasswords("a brand new passphrase");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    await waitFor(() =>
      expect(mocks.showMessage).toHaveBeenCalledWith(
        "success",
        "Password changed. Your other devices have been signed out.",
      ),
    );
    const [, init] = calls("PATCH", "/api/account/password")[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      currentPassword: "correct horse battery",
      newPassword: "a brand new passphrase",
    });
    expect(screen.getByLabelText("New password")).toHaveValue("");
    await waitFor(() => expect(calls("GET", "/api/account/sessions")).toHaveLength(2));
  });

  it("catches a mismatched confirmation before calling the server", () => {
    routeFetch({ "GET /api/account/sessions": () => jsonResponse(200, { sessions: [] }) });
    renderSettings("/settings/security");

    fillPasswords("a brand new passphrase", "a different one");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
    expect(calls("PATCH", "/api/account/password")).toHaveLength(0);
  });
});

describe("Security section: sessions", () => {
  const sessions = [
    { id: "s-laptop", current: true, browser: "Firefox", os: "Windows", createdAt: "2026-12-01T10:00:00Z", lastActiveAt: "2026-12-12T09:00:00Z" },
    { id: "s-phone", current: false, browser: "Safari", os: "iOS", createdAt: "2026-11-20T10:00:00Z", lastActiveAt: "2026-12-10T09:00:00Z" },
    { id: "s-tablet", current: false, browser: "Chrome", os: "Android", createdAt: "2026-11-02T10:00:00Z", lastActiveAt: "2026-12-05T09:00:00Z" },
  ];

  it("lists where the Host is signed in", async () => {
    routeFetch({ "GET /api/account/sessions": () => jsonResponse(200, { sessions }) });
    renderSettings("/settings/security");

    const current = await screen.findByRole("listitem", { name: "Firefox on Windows" });
    expect(current).toHaveTextContent("This device");
    expect(screen.getByRole("listitem", { name: "Safari on iOS" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "Chrome on Android" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out Firefox on Windows" })).not.toBeInTheDocument();
  });

  it("signs one other device out", async () => {
    let remaining = sessions;
    routeFetch({
      "GET /api/account/sessions": () => jsonResponse(200, { sessions: remaining }),
      "DELETE /api/account/sessions/s-phone": () => {
        remaining = sessions.filter((s) => s.id !== "s-phone");
        return jsonResponse(204);
      },
    });
    renderSettings("/settings/security");

    fireEvent.click(await screen.findByRole("button", { name: "Sign out Safari on iOS" }));

    await waitFor(() => expect(screen.queryByRole("listitem", { name: "Safari on iOS" })).not.toBeInTheDocument());
    expect(calls("DELETE", "/api/account/sessions/s-phone")).toHaveLength(1);
  });

  it("signs out every other device", async () => {
    let remaining = sessions;
    routeFetch({
      "GET /api/account/sessions": () => jsonResponse(200, { sessions: remaining }),
      "DELETE /api/account/sessions": () => {
        remaining = sessions.filter((s) => s.current);
        return jsonResponse(204);
      },
    });
    renderSettings("/settings/security");

    fireEvent.click(await screen.findByRole("button", { name: "Sign out of all other devices" }));

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(mocks.showMessage).toHaveBeenCalledWith("success", "Signed out of all other devices");
  });
});

describe("Appearance section", () => {
  let prefersDark = false;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    prefersDark = false;
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" && prefersDark,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  it("defaults to light, even on a device that prefers dark", () => {
    prefersDark = true;
    applyTheme();
    renderSettings("/settings/appearance");

    expect(screen.getByRole("radio", { name: /light/i })).toBeChecked();
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it.each(["Dark", "System"])("shows %s as coming soon", (label) => {
    renderSettings("/settings/appearance");

    const option = screen.getByRole("radio", { name: new RegExp(label, "i") });
    expect(option).toBeDisabled();
    expect(option.closest("label")).toHaveTextContent("Coming soon");

    fireEvent.click(option.closest("label")!);
    expect(screen.getByRole("radio", { name: /light/i })).toBeChecked();
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("falls back to light when this browser saved a theme that is not available yet", () => {
    localStorage.setItem("eventsphere-theme", "dark");
    applyTheme();
    renderSettings("/settings/appearance");

    expect(document.documentElement).not.toHaveClass("dark");
    expect(screen.getByRole("radio", { name: /light/i })).toBeChecked();
  });
});

describe("Account section: delete account", () => {
  function openDeleteDialog() {
    renderSettings("/settings/account");
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    return screen.getByRole("dialog", { name: "Delete your account?" });
  }

  it("deletes the account after confirming the password, then leaves", async () => {
    routeFetch({ "DELETE /api/account": () => jsonResponse(204) });
    const dialog = openDeleteDialog();

    fireEvent.change(within(dialog).getByLabelText("Password"), { target: { value: "correct horse battery" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete my account" }));

    expect(await screen.findByRole("heading", { name: "Home page" })).toBeInTheDocument();
    const [, init] = calls("DELETE", "/api/account")[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ password: "correct horse battery" });
    expect(mocks.clearUser).toHaveBeenCalled();
    expect(mocks.showMessage).toHaveBeenCalledWith("success", "Your account has been deleted");
  });

  it("keeps the dialog open on a wrong password", async () => {
    routeFetch({
      "DELETE /api/account": () =>
        jsonResponse(400, { error: "Please check the highlighted fields", fields: { password: "Incorrect password" } }),
    });
    const dialog = openDeleteDialog();

    fireEvent.change(within(dialog).getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete my account" }));

    expect(await within(dialog).findByText("Incorrect password")).toBeInTheDocument();
    expect(mocks.clearUser).not.toHaveBeenCalled();
  });

  it("can be cancelled", () => {
    const dialog = openDeleteDialog();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
