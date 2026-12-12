import { CalendarCheck } from "lucide-react";
import { Link, useLocation } from "react-router";
import { useAuth } from "@/features/auth/context/AuthContext";

type LogoProps = {
    showText?: "always" | "never" | "responsive";
    className?: string;
};

export default function Logo({
    showText = "always",
    className = "",
}: LogoProps) {
    const textVisibility = {
        always: "",
        never: "hidden",
        responsive: "hidden sm:inline",
    };

    const { user } = useAuth();
    const { pathname } = useLocation();

    // Logged-in users (including guests) treat the dashboard as home.
    const homePath = user ? "/dashboard" : "/";

    // A client-side navigation to the page you're already on does nothing,
    // so reload the document instead to make the logo always reset the page.
    const isOnHomePage = pathname === homePath;

    return (
        <Link
            to={homePath}
            reloadDocument={isOnHomePage}
            aria-label="EventSphere AI home"
            className={`inline-flex items-center gap-3 ${className}`}
        >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary">
                <CalendarCheck
                    size={18}
                    strokeWidth={1.8}
                    className="text-primary-foreground"
                />
            </div>

            {showText !== "never" && (
                <span
                    className={`font-bold tracking-tight text-foreground text-[16px] md:text-[22px] ${textVisibility[showText]}`}
                >
                    EventSphere AI
                </span>
            )}
        </Link>
    );
}