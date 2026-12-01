import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import Loading from "@/components/common/Loading";

export default function ProtectedRoute() {
  const { status } = useAuth();

  if (status === "loading") {
    return <Loading />
  }

  if (status === "unauthenticated") {
    return <Navigate to="/" />
  }

  if (status === "error") {
    toast.error("Something went wrong. Please try again later.");
  }

  return <Outlet />
};