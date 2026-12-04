import { Search } from "lucide-react";

import type { EventListStatus } from "../services/eventsService";

const statusFilters: { label: string; value: EventListStatus | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Ongoing", value: "ongoing" },
  { label: "Upcoming", value: "upcoming" },
];

interface EventFiltersProps {
  search: string;
  status: EventListStatus | undefined;
  onSearchChange: (search: string) => void;
  onStatusChange: (status: EventListStatus | undefined) => void;
}

export default function EventFilters({
  search,
  status,
  onSearchChange,
  onStatusChange,
}: EventFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div className="relative w-full lg:max-w-xl">
        <label htmlFor="event-search" className="sr-only">
          Search events
        </label>

        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

        <input
          id="event-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by event name or venue"
          className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-3 focus:ring-ring/20"
        />
      </div>

      <div
        role="group"
        aria-label="Filter events by status"
        className="flex flex-wrap gap-2"
      >
        {statusFilters.map((filter) => {
          const isActive = status === filter.value;

          return (
            <button
              key={filter.label}
              type="button"
              aria-pressed={isActive}
              onClick={() => onStatusChange(filter.value)}
              className={`h-9 rounded-full border px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
