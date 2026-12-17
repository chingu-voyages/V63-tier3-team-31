import { Clock3, MapPin } from "lucide-react";
import type { DashboardEvent } from "../types";
import { Link } from "react-router";
import EventImage from "./EventImage";

interface HappeningNowSectionProps {
    event: DashboardEvent | null;
}

export default function HappeningNowSection({
    event,
}: HappeningNowSectionProps) {
    return (
        <section className="space-y-4">
            <h2>Happening now</h2>

            {!event ? (
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-6 shadow-sm sm:px-8 sm:py-8">
                    <p className="text-sm text-muted-foreground sm:text-base">
                        No event is happening right now.
                    </p>

                    <Link
                        to="/events"
                        className="shrink-0 text-sm font-medium text-primary hover:underline sm:text-base"
                    >
                        View all events →
                    </Link>
                </div>
                // Your existing ongoing event card
            ) : (
                <Link
                    to={`/events/${encodeURIComponent(event.id)}`}
                    aria-label={`View event: ${event.title}`}
                    className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow group-hover:shadow-md">
                        <div className="grid gap-6 md:grid-cols-[320px_minmax(0,1fr)] md:items-center">
                            {/* Left side - image */}
                            <div className="relative overflow-hidden rounded-xl">
                                <EventImage
                                    src={event.imageUrl}
                                    alt={event.title}
                                    className="h-56 w-full md:h-48"
                                />

                                <span className="caption-text absolute left-3 top-3 rounded-full bg-emerald-600 px-3 py-1 text-white">
                                    Ongoing
                                </span>
                            </div>

                            {/* Right side - only the 3 data */}
                            <div className="min-w-0 space-y-4">
                                <h3
                                    className="min-w-0 truncate text-[20px] font-bold sm:text-[24px]"
                                    title={event.title}
                                >
                                    {event.title}
                                </h3>

                                <div className="space-y-3 text-muted-foreground">
                                    <div className="flex items-center gap-2">
                                        <Clock3 className="size-4 shrink-0" />
                                        <span className="body-regular">{event.dateTimeLabel}</span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <MapPin className="size-4 shrink-0" />
                                        <span className="body-regular">{event.venue}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </article>
                </Link>
            )
            }
        </section >
    );
}