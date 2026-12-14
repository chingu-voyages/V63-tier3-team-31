import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";
import type { AttendeeSuggestion } from "../types";
import { useAttendeeSuggestions } from "../hooks/useAttendeeSuggestions";

interface EventAttendeeSearchProps {
  userId: string | null;
  eventId: string;
  onSelect: (attendee: AttendeeSuggestion | null) => void;
}

export default function EventAttendeeSearch({
  userId,
  eventId,
  onSelect,
}: EventAttendeeSearchProps) {
  const [inputValue, setInputValue] = useState("");
  const [debouncedValue, setDebouncedValue] = useState("");
  const [selectedSuggestion, setSelectedSuggestion] =
    useState<AttendeeSuggestion | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const baseId = useId();
  const inputId = `${baseId}-search`;
  const listboxId = `${baseId}-listbox`;
  const activeOptionId =
    activeIndex >= 0 ? `${baseId}-option-${activeIndex}` : undefined;
  const trimmedInput = inputValue.trim();
  const queryTerm =
    !selectedSuggestion && trimmedInput === debouncedValue
      ? debouncedValue
      : "";
  const suggestionsQuery = useAttendeeSuggestions(
    userId,
    eventId,
    queryTerm,
  );
  const suggestions = suggestionsQuery.data?.suggestions ?? [];
  const showResults = isOpen && Boolean(trimmedInput) && !selectedSuggestion;
  const isWaitingForSearch = Boolean(trimmedInput) && !queryTerm;

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedValue(inputValue.trim().slice(0, 100)),
      200,
    );
    return () => window.clearTimeout(timer);
  }, [inputValue]);

  function chooseSuggestion(suggestion: AttendeeSuggestion) {
    setSelectedSuggestion(suggestion);
    setInputValue(suggestion.name);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelect(suggestion);
  }

  function handleChange(value: string) {
    setInputValue(value);
    setIsOpen(true);
    setActiveIndex(-1);
    if (selectedSuggestion) {
      setSelectedSuggestion(null);
      onSelect(null);
    }
  }

  function clearSearch() {
    setInputValue("");
    setSelectedSuggestion(null);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelect(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (event.key === "ArrowDown" && suggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => Math.min(index + 1, suggestions.length - 1));
      return;
    }

    if (event.key === "ArrowUp" && suggestions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }

    if (
      event.key === "Enter" &&
      showResults &&
      activeIndex >= 0 &&
      suggestions[activeIndex]
    ) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeIndex]);
    }
  }

  return (
    <div className="relative w-full max-w-xl">
      <label htmlFor={inputId} className="sr-only">
        Search attendees
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls={showResults ? listboxId : undefined}
          aria-activedescendant={showResults ? activeOptionId : undefined}
          aria-label="Search attendees"
          autoComplete="off"
          maxLength={100}
          value={inputValue}
          placeholder="Search attendees by name"
          onFocus={() => {
            if (trimmedInput && !selectedSuggestion) setIsOpen(true);
          }}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-10 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
        {inputValue && (
          <button
            type="button"
            aria-label="Clear attendee search"
            onClick={clearSearch}
            className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>

      {showResults && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Attendee name suggestions"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-lg"
        >
          {isWaitingForSearch || suggestionsQuery.isPending ? (
            <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
              Searching attendees...
            </p>
          ) : suggestionsQuery.isError ? (
            <div className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span role="alert" className="text-destructive">
                Could not search attendees.
              </span>
              <button
                type="button"
                onClick={() => void suggestionsQuery.refetch()}
                className="font-medium text-primary hover:underline"
              >
                Retry
              </button>
            </div>
          ) : suggestions.length > 0 ? (
            suggestions.map((suggestion, index) => (
              <button
                key={suggestion.id}
                id={`${baseId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(suggestion)}
                className={`block w-full px-3 py-2 text-left text-sm text-foreground ${
                  index === activeIndex ? "bg-muted" : "hover:bg-muted"
                }`}
              >
                {suggestion.name}
              </button>
            ))
          ) : (
            <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
              No matching results found. Please try a different keyword
            </p>
          )}
        </div>
      )}
    </div>
  );
}
