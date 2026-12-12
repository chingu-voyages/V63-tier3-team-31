import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/ApiError";
import { useSignUpModal } from "../context/SignUpModalContext";

/** Starts a guest session and tracks its pending state for the calling button. */
export function useGuestLogin() {
    const { handleGuestLogin } = useSignUpModal();
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function loginAsGuest() {
        setIsSubmitting(true);

        try {
            await handleGuestLogin();
        } catch (error) {
            if (error instanceof ApiError) {
                toast.error("Connection lost. Please try again", {
                    id: "connection-lost",
                });
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    return { loginAsGuest, isSubmitting };
}
