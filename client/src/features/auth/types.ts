export type User = {
  id: string;
  name: string;
  accountType: "guest" | "registered";
};

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";