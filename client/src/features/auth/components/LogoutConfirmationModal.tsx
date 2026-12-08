
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router";
import { useState } from "react";

import { useAuth } from "../context/AuthContext";

type LogoutConfirmationModalProps = {
    isOpen: boolean;
    onClose: () => void;
    /** A Guest's data is deleted on log out; a Registered Host's is kept. */
    isGuest?: boolean;
};

export default function LogoutConfirmationModal({
    isOpen,
    onClose,
    isGuest = true,
}: LogoutConfirmationModalProps) {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [error, setError] = useState("");

    if (!isOpen) return null;

    async function handleConfirmLogout() {
        if (isLoggingOut) return;

        setIsLoggingOut(true);
        setError("");

        try {
            await logout();
            onClose();
            navigate("/", { replace: true });
        } catch {
            setError("Failed to log out. Please try again.");
        } finally {
            setIsLoggingOut(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-110 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isLoggingOut) {
                    onClose();
                }
            }}
        >   <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            aria-describedby="logout-description"
            className="w-full rounded-t-[30px] bg-white px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3 shadow-xl sm:max-w-126.25 sm:rounded-xl sm:p-7"
        >
                {/* Mobile drag handle */}
                <div className="mx-auto mb-6 h-1.5 w-16 rounded-full bg-gray-300 sm:hidden" />

                {/* Heading */}
                <div className="flex items-start gap-4">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-red-100">
                        <LogOut className="size-5 text-red-600" />
                    </div>

                    <div>
                        <h2
                            id="logout-title"
                            className="text-lg font-semibold text-slate-800"
                        >
                            {isGuest ? "Log out as Guest?" : "Log out?"}
                        </h2>

                        <p
                            id="logout-description"
                            className="mt-1 text-sm text-slate-500"
                        >
                            {isGuest
                                ? "Your guest data will be deleted. Sign up first to keep it."
                                : "Your events stay saved. Log in again to pick up where you left off."}
                        </p>
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <p role="alert" className="mt-4 text-sm text-red-600">
                        {error}
                    </p>
                )}

                {/* Actions */}
                <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isLoggingOut}
                        className="h-12 rounded-lg border border-slate-300 bg-white px-6 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleConfirmLogout}
                        disabled={isLoggingOut}
                        className="h-12 rounded-lg bg-red-600 px-6 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                        {isLoggingOut ? "Logging out..." : isGuest ? "Logout as Guest" : "Log out"}
                    </button>
                </div>
            </div>
        </div>
    );
}