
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
  logoutUser,
} from "../services/authService";
import { ApiError } from "@/lib/ApiError";

type AuthContextType = {
  user: User | null;
  status: AuthStatus;
  loginGuest: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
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

  async function logout() {
    await logoutUser();

    setUser(null);
    setStatus("unauthenticated");
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        loginGuest,
        logout,
        refreshUser,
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