import type { User } from "../types";
import { ApiError } from "../../../lib/ApiError";
import { apiFetch } from "@/lib/apiFetch";

const API_BASE = "/api/auth";

type AuthResponse = {
  user: User
};

export async function getCurrentUser(): Promise<User | null> {
  const { user } = await apiFetch<AuthResponse>(`${API_BASE}/me`)

  if (!user || user.accountType !== "guest") {
    throw new ApiError("Something went wrong. Please try again later.");
  }

  return user;
}

export async function loginAsGuest(): Promise<User> {
  const { user } = await apiFetch<AuthResponse>(`${API_BASE}/guest-login`, { method: "POST" })

  if (!user || user.accountType !== "guest") {
    throw new ApiError("Something went wrong. Please try again later.");
  }

  return user;
}

export async function logoutUser(): Promise<void> {
  await apiFetch(`${API_BASE}/me`, {
    method: "DELETE",
  });
}