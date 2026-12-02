import { CalendarCheck } from "lucide-react";
import { Link } from "react-router";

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

    return (
        <Link
            to="/"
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