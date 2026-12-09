import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import { CalendarCheck, Eye, EyeOff, X } from "lucide-react";
import { showApiError } from "@/lib/showMessage";
import { ApiError } from "@/lib/ApiError";
import type { Credentials, SignUpInput } from "../services/authService";

export type AuthMode = "signup" | "login";

type FieldErrors = Partial<Record<"name" | "email" | "password" | "confirmPassword", string>>;

type AuthModalProps = {
    isOpen: boolean;
    mode: AuthMode;
    /** A Guest is signed in: signing up upgrades them, logging in moves their data. */
    isGuest: boolean;
    onModeChange: (mode: AuthMode) => void;
    onClose: () => void;
    onSignUp: (input: SignUpInput) => Promise<void>;
    onLogin: (input: Credentials) => Promise<void>;
    onContinueAsGuest: () => Promise<void> | void;
};

const PASSWORD_MIN_LENGTH = 8;

const inputClass =
    "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15 aria-invalid:border-red-500";

/** Reads `{ error, fields }` from a failed auth request. */
function readApiError(error: unknown): { message: string; fields: FieldErrors } | null {
    if (!(error instanceof ApiError) || !error.data || typeof error.data !== "object") return null;
    const data = error.data as { error?: unknown; fields?: unknown };
    return {
        message: typeof data.error === "string" ? data.error : error.message,
        fields: data.fields && typeof data.fields === "object" ? (data.fields as FieldErrors) : {},
    };
}

/**
 * The sign-up / log-in dialog. Mount it with a `key` that changes on each opening so every
 * opening starts with an empty form.
 */
export default function AuthModal({
    isOpen,
    mode,
    isGuest,
    onModeChange,
    onClose,
    onSignUp,
    onLogin,
    onContinueAsGuest,
}: AuthModalProps) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

    const titleId = useId();
    const isSignUp = mode === "signup";

    useEffect(() => {
        if (!isOpen) return;

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && !isSubmitting) onClose();
        }

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, isSubmitting, onClose]);

    if (!isOpen) return null;

    /** Switches between sign-up and log-in, keeping the email typed so far. */
    function switchMode() {
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setError("");
        setFieldErrors({});
        onModeChange(isSignUp ? "login" : "signup");
    }

    function validate(): FieldErrors {
        const errors: FieldErrors = {};
        if (!email.trim()) errors.email = "Email is required";
        if (!password) errors.password = "Password is required";
        else if (isSignUp && password.length < PASSWORD_MIN_LENGTH) {
            errors.password = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
        }
        if (isSignUp) {
            if (!confirmPassword) errors.confirmPassword = "Please confirm your password";
            else if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match";
        }
        return errors;
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting) return;

        const errors = validate();
        setFieldErrors(errors);
        setError("");
        if (Object.keys(errors).length) return;

        setIsSubmitting(true);
        try {
            if (isSignUp) {
                await onSignUp({ email: email.trim(), password, name: name.trim() || undefined });
            } else {
                await onLogin({ email: email.trim(), password });
            }
            setName("");
            setEmail("");
        } catch (err) {
            const apiError = readApiError(err);
            if (apiError) {
                setFieldErrors(apiError.fields);
                setError(Object.keys(apiError.fields).length ? "" : apiError.message);
            } else {
                showApiError(err, "auth-error");
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    async function handleGuestLogin() {
        setIsSubmitting(true);
        setError("");

        try {
            await onContinueAsGuest();
        } catch (err) {
            showApiError(err, "guest-login-error");
        } finally {
            setIsSubmitting(false);
        }
    }

    const title = isSignUp
        ? isGuest ? "Save your guest work" : "Create your account"
        : "Welcome back";

    const subtitle = isGuest
        ? isSignUp
            ? "Create an account to keep your events and attendees."
            : "Your guest events and attendees will move into your account."
        : null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-0 sm:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isSubmitting) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative h-dvh w-full overflow-y-auto bg-white px-6 py-8 sm:h-auto sm:max-h-[90dvh] sm:max-w-113.5 sm:rounded-xl sm:px-8 sm:shadow-xl"
            >
                <button
                    type="button"
                    onClick={onClose}
                    disabled={isSubmitting}
                    aria-label={isSignUp ? "Close sign-up modal" : "Close log-in modal"}
                    className="absolute right-7 top-7 text-slate-400 transition-colors hover:text-slate-700"
                >
                    <X className="size-5" />
                </button>

                <div className="mb-7 flex flex-col items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
                        <CalendarCheck className="size-5 text-primary-foreground" strokeWidth={1.8} />
                    </div>

                    <h2 id={titleId} className="text-center text-xl font-semibold text-slate-800">
                        {title}
                    </h2>

                    {subtitle && (
                        <p className="text-center text-sm text-slate-500">{subtitle}</p>
                    )}
                </div>

                <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                    {isSignUp && (
                        <div className="space-y-2">
                            <label htmlFor="auth-name" className="block text-left text-sm font-medium text-slate-800">
                                Name
                            </label>
                            <input
                                id="auth-name"
                                type="text"
                                autoComplete="name"
                                placeholder="Alex Morgan"
                                maxLength={100}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                aria-invalid={Boolean(fieldErrors.name)}
                                aria-describedby={fieldErrors.name ? "auth-name-error" : undefined}
                                className={inputClass}
                            />
                            {fieldErrors.name && (
                                <p id="auth-name-error" className="text-sm text-red-500">{fieldErrors.name}</p>
                            )}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label htmlFor="auth-email" className="block text-left text-sm font-medium text-slate-800">
                            Email <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="auth-email"
                            type="email"
                            autoComplete="email"
                            placeholder="alex@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            aria-invalid={Boolean(fieldErrors.email)}
                            aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
                            className={inputClass}
                        />
                        {fieldErrors.email && (
                            <p id="auth-email-error" className="text-sm text-red-500">{fieldErrors.email}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="auth-password" className="block text-left text-sm font-medium text-slate-800">
                            Password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <input
                                id="auth-password"
                                type={showPassword ? "text" : "password"}
                                autoComplete={isSignUp ? "new-password" : "current-password"}
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                minLength={isSignUp ? PASSWORD_MIN_LENGTH : undefined}
                                aria-invalid={Boolean(fieldErrors.password)}
                                aria-describedby={fieldErrors.password ? "auth-password-error" : undefined}
                                className={`${inputClass} pr-11`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                            >
                                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                            </button>
                        </div>
                        {fieldErrors.password && (
                            <p id="auth-password-error" className="text-sm text-red-500">{fieldErrors.password}</p>
                        )}
                    </div>

                    {isSignUp && (
                        <div className="space-y-2">
                            <label htmlFor="auth-confirm-password" className="block text-left text-sm font-medium text-slate-800">
                                Confirm password <span className="text-red-500">*</span>
                            </label>
                            <input
                                id="auth-confirm-password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                placeholder="••••••••"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                onPaste={(e) => e.preventDefault()}
                                required
                                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                                aria-describedby={fieldErrors.confirmPassword ? "auth-confirm-password-error" : undefined}
                                className={inputClass}
                            />
                            {fieldErrors.confirmPassword && (
                                <p id="auth-confirm-password-error" className="text-sm text-red-500">
                                    {fieldErrors.confirmPassword}
                                </p>
                            )}
                        </div>
                    )}

                    {error && (
                        <p role="alert" className="text-sm text-red-500">{error}</p>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="mt-1 h-11 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                        {isSubmitting ? "Please wait..." : isSignUp ? "Sign up" : "Log in"}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-600">
                    {isSignUp ? "Already have an account? " : "Don't have an account? "}
                    <button
                        type="button"
                        onClick={switchMode}
                        disabled={isSubmitting}
                        className="font-medium text-primary hover:underline"
                    >
                        {isSignUp ? "Log in" : "Sign up"}
                    </button>
                </p>

                {!isGuest && (
                    <>
                        <div className="my-6 flex items-center gap-3">
                            <div className="h-px flex-1 bg-slate-200" />
                            <span className="text-xs text-slate-400">OR</span>
                            <div className="h-px flex-1 bg-slate-200" />
                        </div>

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
                    </>
                )}
            </div>
        </div>
    );
}
