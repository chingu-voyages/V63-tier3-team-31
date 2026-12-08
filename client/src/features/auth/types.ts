export type User = {
  id: string;
  name: string | null;
  email: string | null;
  accountType: "guest" | "registered";
};

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";