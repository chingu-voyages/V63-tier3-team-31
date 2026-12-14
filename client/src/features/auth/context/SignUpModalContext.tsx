import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import AuthModal, { type AuthMode } from "../components/AuthModal";
import { useAuth } from "./AuthContext";
import type { Credentials, SignUpInput } from "../services/authService";
import { showMessage } from "@/lib/showMessage";

type SignUpModalContextType = {
    openSignUp: () => void;
    openLogin: () => void;
    closeSignUp: () => void;
    handleGuestLogin: () => Promise<void>;
};

const SignUpModalContext = createContext<SignUpModalContextType | null>(null);

/** Owns the sign-up / log-in modal, so any page can open it. */
export function SignUpModalProvider({
    children,
}: {
    children: ReactNode;
}) {
    const [isOpen, setIsOpen] = useState(false);
    /** Bumped on every opening to remount the modal with an empty form. */
    const [openCount, setOpenCount] = useState(0);
    const [mode, setMode] = useState<AuthMode>("signup");
    const navigate = useNavigate();
    const { user, loginGuest, signUp, login } = useAuth();

    const isGuest = user?.accountType === "guest";

    const open = useCallback((next: AuthMode) => {
        setMode(next);
        setIsOpen(true);
        setOpenCount((count) => count + 1);
    }, []);
    const close = useCallback(() => setIsOpen(false), []);

    function finish() {
        setIsOpen(false);
        navigate("/dashboard");
    }

    const handleGuestLogin = async () => {
        await loginGuest();
        finish();
    };

    async function handleSignUp(input: SignUpInput) {
        await signUp(input);
        showMessage(
            "success",
            isGuest ? "Account created. Your guest data is now saved." : "Account created. Welcome!",
            "auth-success",
        );
        finish();
    }

    async function handleLogin(input: Credentials) {
        await login(input);
        showMessage(
            "success",
            isGuest ? "Logged in. Your guest data was added to your account." : "Welcome back!",
            "auth-success",
        );
        finish();
    }

    return (
        <SignUpModalContext.Provider
            value={{
                openSignUp: () => open("signup"),
                openLogin: () => open("login"),
                closeSignUp: close,
                handleGuestLogin,
            }}
        >
            {children}

            <AuthModal
                key={openCount}
                isOpen={isOpen}
                mode={mode}
                isGuest={isGuest}
                onModeChange={setMode}
                onClose={close}
                onSignUp={handleSignUp}
                onLogin={handleLogin}
                onContinueAsGuest={handleGuestLogin}
            />
        </SignUpModalContext.Provider>
    );
}

export function useSignUpModal() {
    const context = useContext(SignUpModalContext);

    if (!context) {
        throw new Error("useSignUpModal must be used within SignUpModalProvider");
    }

    return context;
}
