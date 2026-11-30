import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";
import {toast} from "sonner";

export default function ProtectedRoute() {
  const { status } = useAuth();

  if (status === "loading") {
    return <div>Checking session...</div>;
  }

  if (status === "error") {
    toast.error("Connection error. Please refresh the page.)", {id: "connection-lost-error"});
  }

  if (status === "unauthenticated") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}