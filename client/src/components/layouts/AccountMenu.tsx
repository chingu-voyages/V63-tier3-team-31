
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { UserRoundPlus, UserRound, ChevronDown, LogIn, Settings } from "lucide-react";
import { useSignUpModal } from "@/features/auth/context/SignUpModalContext";
import { useAuth } from "@/features/auth/context/AuthContext";

type AccountMenuProps = {
    variant: "sidebar" | "mobile";
};

export default function AccountMenu({ variant }: AccountMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const { openSignUp, openLogin } = useSignUpModal();
    const { user } = useAuth();
    const isGuest = user?.accountType !== "registered";
    const isMobile = variant === "mobile";

    useEffect(() => {
        if (!isOpen) return;

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setIsOpen(false);
        }

        function handlePointerDown(event: PointerEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        }


        document.addEventListener("keydown", handleKeyDown);

        if (!isMobile) {
            document.addEventListener("pointerdown", handlePointerDown);
        }

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, [isOpen, isMobile]);

    function handleSignUp() {
        setIsOpen(false);
        openSignUp();
    }

    function handleLogin() {
        setIsOpen(false);
        openLogin();
    }

    const settingsLink = (
        <Link
            to="/settings"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex w-full items-center gap-3 border-t border-border px-4 py-4 text-left text-sm font-medium text-slate-700 hover:bg-muted/50"
        >
            <Settings className="size-5 shrink-0" />
            <span>Settings</span>
        </Link>
    );

    const accountContent = isGuest ? (
        <>
            <button
                type="button"
                onClick={handleSignUp}
                className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-medium text-primary hover:bg-muted/50"
            >
                <UserRoundPlus className="size-5 shrink-0" />
                <span>Sign up</span>
            </button>
            <button
                type="button"
                onClick={handleLogin}
                className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-medium text-slate-700 hover:bg-muted/50"
            >
                <LogIn className="size-5 shrink-0" />
                <span>Log in</span>
            </button>
        </>
    ) : (
        <div className="px-4 py-4 text-left text-sm">
            <p className="font-medium text-slate-800">{user?.name || "Signed in"}</p>
            <p className="mt-0.5 truncate text-slate-500">{user?.email}</p>
        </div>
    );

    const menuContent = (
        <>
            {accountContent}
            {settingsLink}
        </>
    );

    return (
        <div ref={containerRef} className="relative">
            {/* Account trigger */}
            <button
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="menu"
                onClick={() => setIsOpen((prev) => !prev)}
                className={
                    isMobile
                        ? "flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium text-muted-foreground"
                        : "flex h-12 w-full items-center justify-center gap-4 rounded-xl px-4 text-muted-foreground hover:bg-muted lg:justify-start"
                }
            >
                <UserRound className="size-5 shrink-0" strokeWidth={1.8} />

                {isMobile ? (
                    <span>Account</span>
                ) : (
                    <>
                        <span className="hidden flex-1 text-left lg:inline">
                            Account
                        </span>
                        <ChevronDown
                            className={`hidden size-4 transition-transform lg:block ${isOpen ? "rotate-180" : ""
                                }`}
                        />
                    </>
                )}
            </button>

            {/* Desktop / tablet dropdown */}
            {!isMobile && isOpen && (
                <div
                    role="menu"
                    aria-label="Account options"
                    className="absolute bottom-full left-full z-50 mb-2 w-56 overflow-hidden rounded-xl border border-border bg-white shadow-lg lg:bottom-full lg:left-0 lg:mb-3 lg:w-full"
                >
                    {menuContent}
                </div>
            )}

            {/* Mobile bottom sheet */}
            {isMobile && isOpen && (
                <div className="fixed inset-0 z-100">
                    <button
                        type="button"
                        aria-label="Close account menu"
                        onClick={() => setIsOpen(false)}
                        className="absolute inset-0 bg-black/40"
                    />

                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Account options"
                        className="absolute inset-x-0 bottom-0 rounded-t-[30px] bg-white px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3 shadow-xl"
                    >
                        {/* Drag handle */}
                        <div className="mx-auto mb-5 h-1.5 w-16 rounded-full bg-gray-300" />

                        <div className="text-base">
                            {menuContent}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}