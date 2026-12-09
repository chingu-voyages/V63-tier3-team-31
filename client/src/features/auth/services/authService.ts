import type { User } from "../types";
import { ApiError } from "../../../lib/ApiError";
import { apiFetch } from "@/lib/apiFetch";

const API_BASE = "/api/auth";

type AuthResponse = {
  user: User
};

export type Credentials = {
  email: string;
  password: string;
};

export type SignUpInput = Credentials & {
  name?: string;
};

function assertUser(user: User | undefined, accountType?: User["accountType"]): User {
  if (!user || (accountType && user.accountType !== accountType)) {
    throw new ApiError("Something went wrong. Please try again later.");
  }
  return user;
}

const jsonPost = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export async function getCurrentUser(): Promise<User> {
  const { user } = await apiFetch<AuthResponse>(`${API_BASE}/me`)
  return assertUser(user);
}

export async function loginAsGuest(): Promise<User> {
  const { user } = await apiFetch<AuthResponse>(`${API_BASE}/guest-login`, { method: "POST" })
  // Resuming a Registered Host's Session is valid too: Continue as Guest never downgrades them.
  return assertUser(user);
}

/** Signs up. A signed-in Guest is upgraded in place and keeps all their data. */
export async function registerUser(input: SignUpInput): Promise<User> {
  const { user } = await apiFetch<AuthResponse>(`${API_BASE}/register`, jsonPost(input));
  return assertUser(user, "registered");
}

/** Logs in. A signed-in Guest's Events and Attendees move into the account. */
export async function loginUser(input: Credentials): Promise<User> {
  const { user } = await apiFetch<AuthResponse>(`${API_BASE}/login`, jsonPost(input));
  return assertUser(user, "registered");
}

export async function logoutUser(): Promise<void> {
  await apiFetch(`${API_BASE}/me`, {
    method: "DELETE",
  });
}
