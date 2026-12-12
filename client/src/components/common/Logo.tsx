import { CalendarCheck } from "lucide-react";
import { Link, useLocation } from "react-router";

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

    // Already on the landing page, so a client-side navigation to "/" would
    // do nothing. Reload the document instead so the logo always resets the page.
    const isOnLandingPage = useLocation().pathname === "/";

    return (
        <Link
            to="/"
            reloadDocument={isOnLandingPage}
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