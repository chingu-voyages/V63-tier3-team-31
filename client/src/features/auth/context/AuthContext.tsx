
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";

import type { AuthStatus, User } from "../types";
import {
  getCurrentUser,
  loginAsGuest,
  loginUser,
  logoutUser,
  registerUser,
  type Credentials,
  type SignUpInput,
} from "../services/authService";
import { ApiError } from "@/lib/ApiError";
import { queryClient } from "@/lib/queryClient";

type AuthContextType = {
  user: User | null;
  status: AuthStatus;
  loginGuest: () => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  login: (input: Credentials) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Replaces the signed-in Host after a Settings change, without a loading state. */
  updateUser: (user: User) => void;
  /** Forgets the Host locally once the server has already ended their Session (e.g. account deleted). */
  clearUser: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  async function refreshUser() {
    setStatus("loading");

    try {

      const currentUser = await getCurrentUser();

      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        setStatus("unauthenticated");
      } else {
        setStatus("error");
      }
    }
  }

  useEffect(() => {
    void refreshUser();
  }, []);

  async function loginGuest() {
    const guest = await loginAsGuest();

    setUser(guest);
    setStatus("authenticated");
  }

  /** Signing in can bring a Guest's data into an account, so cached queries are refetched. */
  async function signIn(request: Promise<User>) {
    const signedIn = await request;

    await queryClient.invalidateQueries();
    setUser(signedIn);
    setStatus("authenticated");
  }

  const signUp = (input: SignUpInput) => signIn(registerUser(input));
  const login = (input: Credentials) => signIn(loginUser(input));

  function clearUser() {
    queryClient.clear();
    setUser(null);
    setStatus("unauthenticated");
  }

  async function logout() {
    await logoutUser();
    clearUser();
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        loginGuest,
        signUp,
        login,
        logout,
        refreshUser,
        updateUser: setUser,
        clearUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}