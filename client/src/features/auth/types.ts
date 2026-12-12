export type User = {
  id: string;
  name: string | null;
  email: string | null;
  /** A small data URL picture, or null for the initials placeholder. */
  avatarUrl?: string | null;
  accountType: "guest" | "registered";
};

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";