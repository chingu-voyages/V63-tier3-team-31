import type { User } from "../types";
import { ApiError } from "./ApiError";

const API_BASE = "/api";

export async function getCurrentUser(): Promise<User | null> {
  const response = await fetch(`${API_BASE}/hello`, {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error("Failed to verify session");
  }

  const { user } = await response.json() as { user: User };
  return user;
}

export async function loginAsGuest(): Promise<User> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}/hello`, {
      credentials: "include",
    });
  } catch {
    throw new ApiError("NETWORK_ERROR")
  }

  if (!response.ok) {
    throw new ApiError("HTTP_ERROR", response.status)
  }

  // Validate the session and retrieve the user.
  const { user } = await response.json() as { user: User };

  if (!user || user.accountType !== "guest") {
    throw new ApiError("HTTP_ERROR", response.status);
  }

  return user;
}

export async function logoutUser(): Promise<void> {
  const response = await fetch(`${API_BASE}/hello`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Logout failed");
  }
}