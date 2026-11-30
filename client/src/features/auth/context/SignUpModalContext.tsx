import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import SignUpModal from "../components/SignUpModal";
import { useNavigate } from "react-router";
import { useAuth } from "./AuthContext";

type SignUpModalContextType = {
    openSignUp: () => void;
    closeSignUp: () => void;
    handleGuestLogin: () => Promise<void>;
};

const SignUpModalContext = createContext<SignUpModalContextType | null>(null);

export function SignUpModalProvider({
    children,
}: {
    children: ReactNode;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const navigate = useNavigate();
    const { loginGuest } = useAuth()

    const handleGuestLogin = async () => {
        await loginGuest();

        setIsOpen(false);
        navigate("/dashboard");
    }

    return (
        <SignUpModalContext.Provider
            value={{
                openSignUp: () => setIsOpen(true),
                closeSignUp: () => setIsOpen(false),
                handleGuestLogin: handleGuestLogin,
            }}
        >
            {children}

            <SignUpModal
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
                onLogin={() => {
                    setIsOpen(false);
                }}
                onSignUp={async () => {
                    throw new Error("Sign-up is not implemented yet");
                }}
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