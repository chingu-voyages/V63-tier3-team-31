import Logo from "../common/Logo";
import { useAuth } from "@/features/auth/context/AuthContext";
import GuestModeBadge from "@/features/auth/components/GuestModeBadge";
import { LogOut } from "lucide-react";
import LogoutConfirmationModal from "@/features/auth/components/LogoutConfirmationModal";
import { useState } from "react";

export default function DashboardHeader() {
  const { user } = useAuth();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const isGuest = user?.accountType === "guest";
  const logoutLabel = isGuest ? "Log out as Guest" : "Log out";

  return (
    <header className="sticky top-0 z-40 flex h-18 w-full shrink-0 items-center justify-between border-b border-border bg-white px-5 md:justify-end md:px-8">
      <div className="md:hidden">
        <Logo showText="responsive"/>
      </div>
      <div className="flex items-center gap-4 md:gap-7">
        {user?.accountType === "guest" && <GuestModeBadge />}
        <button
          onClick={() => setIsLogoutModalOpen(true)}
          type="button"
          aria-label={logoutLabel}
          title={logoutLabel}
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-white text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut className="size-5" strokeWidth={1.8} />
        </button>

        <LogoutConfirmationModal
          isOpen={isLogoutModalOpen}
          onClose={() => setIsLogoutModalOpen(false)}
          isGuest={isGuest}
        />
      </div>
    </header>
  );
}