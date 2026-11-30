
import { useEffect, useId, useState } from "react";
import { CalendarCheck, Eye, EyeOff, X } from "lucide-react";
import { toast } from "sonner";
import { ApiError } from "../services/ApiError";

type SignUpModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onLogin: () => void;
    onSignUp: (email: string, password: string) => Promise<void>;
    onContinueAsGuest: () => Promise<void> | void;
};

export default function SignUpModal({
    isOpen,
    onClose,
    onLogin,
    onContinueAsGuest,
}: SignUpModalProps) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    const titleId = useId();

    useEffect(() => {
        if (!isOpen) return;

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") onClose();
        }

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    async function handleGuestLogin() {
        setIsSubmitting(true);
        setError("");

        try {
            await onContinueAsGuest();
        } catch (error) {
            if (error instanceof ApiError && error.message === "NETWORK_ERROR") {
                toast.error("Connection lost. Please try again", {
                    id: "conneciton-lost",
                });
            } else {
                toast.error("Something went wrong. Please try again", {
                    id: "guest-login-error"
                })
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-0 sm:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative h-dvh w-full overflow-y-auto bg-white px-6 py-8 sm:h-auto sm:max-h-[90dvh] sm:max-w-113.5 sm:rounded-xl sm:px-8 sm:shadow-xl"
            >
                {/* Close button */}
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close sign-up modal"
                    className="absolute right-7 top-7 text-slate-400 transition-colors hover:text-slate-700"
                >
                    <X className="size-5" />
                </button>

                {/* Header */}
                <div className="mb-7 flex flex-col items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
                        <CalendarCheck
                            className="size-5 text-primary-foreground"
                            strokeWidth={1.8}
                        />
                    </div>

                    <h2
                        id={titleId}
                        className="text-center text-xl font-semibold text-slate-800"
                    >
                        Create your account
                    </h2>
                </div>

                {/* Sign-up form */}
                <form className="space-y-4">
                    <div className="space-y-2">
                        <label
                            htmlFor="signup-email"
                            className="block text-left text-sm font-medium text-slate-800"
                        >
                            Email <span className="text-red-500">*</span>
                        </label>

                        <input
                            id="signup-email"
                            type="email"
                            autoComplete="email"
                            placeholder="alex@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                    </div>

                    <div className="space-y-2">
                        <label
                            htmlFor="signup-password"
                            className="block text-left text-sm font-medium text-slate-800"
                        >
                            Password <span className="text-red-500">*</span>
                        </label>

                        <div className="relative">
                            <input
                                id="signup-password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                minLength={8}
                                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 pr-11 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15"
                            />

                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                            >
                                {showPassword ? (
                                    <EyeOff className="size-5" />
                                ) : (
                                    <Eye className="size-5" />
                                )}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <p role="alert" className="text-sm text-red-500">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={status === "loading"}
                        className="mt-1 h-11 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                        Sign up
                    </button>
                </form>

                {/* Login */}
                <p className="mt-6 text-center text-sm text-slate-600">
                    Already have an account?{" "}
                    <button
                        type="button"
                        onClick={onLogin}
                        className="font-medium text-primary hover:underline"
                    >
                        Log in
                    </button>
                </p>

                {/* Separator */}
                <div className="my-6 flex items-center gap-3">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-xs text-slate-400">OR</span>
                    <div className="h-px flex-1 bg-slate-200" />
                </div>

                {/* Guest login */}
                <button
                    type="button"
                    onClick={handleGuestLogin}
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                >
                    {isSubmitting ? "Please wait..." : "Continue as Guest"}
                </button>

                <p className="mx-auto mt-5 max-w-90 text-center text-xs leading-5 text-slate-500">
                    Guests can create events and manage attendees.
                    Sign up to unlock AI analytics.
                </p>
            </div>
        </div>
    );
}