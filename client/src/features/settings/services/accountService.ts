import { apiFetch } from "@/lib/apiFetch";
import type { User } from "@/features/auth/types";

const API_BASE = "/api/account";

type UserResponse = { user: User };

function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export async function updateProfile(input: { name: string }): Promise<User> {
  const { user } = await apiFetch<UserResponse>(`${API_BASE}/profile`, jsonRequest("PATCH", input));
  return user;
}

export async function updateAvatar(image: string): Promise<User> {
  const { user } = await apiFetch<UserResponse>(`${API_BASE}/avatar`, jsonRequest("PUT", { image }));
  return user;
}

export async function removeAvatar(): Promise<User> {
  const { user } = await apiFetch<UserResponse>(`${API_BASE}/avatar`, { method: "DELETE" });
  return user;
}

export async function updateEmail(input: { email: string; currentPassword: string }): Promise<User> {
  const { user } = await apiFetch<UserResponse>(`${API_BASE}/email`, jsonRequest("PATCH", input));
  return user;
}

/** Signs out every other browser; this one stays signed in. */
export async function changePassword(input: { currentPassword: string; newPassword: string }): Promise<void> {
  await apiFetch(`${API_BASE}/password`, jsonRequest("PATCH", input));
}

export type AccountSession = {
  id: string;
  current: boolean;
  browser: string;
  os: string;
  createdAt: string;
  lastActiveAt: string;
};

export async function listSessions(): Promise<AccountSession[]> {
  const { sessions } = await apiFetch<{ sessions: AccountSession[] }>(`${API_BASE}/sessions`);
  return sessions;
}

export async function revokeSession(id: string): Promise<void> {
  await apiFetch(`${API_BASE}/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Signs out every browser except this one. */
export async function revokeOtherSessions(): Promise<void> {
  await apiFetch(`${API_BASE}/sessions`, { method: "DELETE" });
}

/** Permanently deletes the account and all its data. The server also ends this Session. */
export async function deleteAccount(password: string): Promise<void> {
  await apiFetch(API_BASE, jsonRequest("DELETE", { password }));
}
