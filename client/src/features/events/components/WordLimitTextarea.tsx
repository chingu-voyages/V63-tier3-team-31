import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { countWords, splitAtWordLimit } from "../validation/createEventForm";

interface WordLimitTextareaProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  limit: number;
  rows?: number;
  placeholder?: string;
  invalid?: boolean;
  /** Ids of elements that describe the field, e.g. its error message. */
  describedBy?: string;
  /** Blocks Enter, for one-line text such as a name. */
  singleLine?: boolean;
  required?: boolean;
}

// Both layers must share these so the highlighted copy lines up with the typed text.
const sharedTextClassName =
  "px-3 py-2.5 font-sans text-sm leading-6 whitespace-pre-wrap break-words";

/**
 * A textarea that shows a live word count and highlights every word past `limit` in red.
 * The text is drawn by a mirror layer behind a transparent textarea, so only the overflow
 * is colored. The textarea grows with its content (no scrollbar), keeping both layers the
 * same width.
 */
export default function WordLimitTextarea({
  id,
  value,
  onChange,
  onBlur,
  limit,
  rows = 3,
  placeholder,
  invalid = false,
  describedBy,
  singleLine = false,
  required = false,
}: WordLimitTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const words = countWords(value);
  const isOverLimit = words > limit;
  const { within, overflow } = splitAtWordLimit(value, limit);
  const counterId = `${id}-word-count`;

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  return (
    <div>
      <div
        className={cn(
          "relative rounded-lg border bg-white transition-colors focus-within:ring-2",
          invalid
            ? "border-red-500 focus-within:ring-red-500/15"
            : "border-slate-300 focus-within:border-primary focus-within:ring-primary/15",
        )}
      >
        <div
          aria-hidden="true"
          data-testid={`${id}-highlight`}
          className={cn(
            sharedTextClassName,
            "pointer-events-none absolute inset-0 overflow-hidden text-slate-800",
          )}
        >
          {within}
          {overflow ? (
            <mark className="rounded-sm bg-red-100 text-red-600">{overflow}</mark>
          ) : null}
          {/* Keeps a trailing new line the same height as in the textarea. */}
          {"​"}
        </div>

        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          placeholder={placeholder}
          required={required}
          aria-required={required}
          aria-invalid={invalid}
          aria-describedby={cn(describedBy, counterId) || undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          onKeyDown={(event) => {
            if (singleLine && event.key === "Enter") event.preventDefault();
          }}
          className={cn(
            sharedTextClassName,
            "relative block w-full resize-none overflow-hidden bg-transparent text-transparent caret-slate-800 outline-none placeholder:text-slate-400",
          )}
        />
      </div>

      <p
        id={counterId}
        className={cn(
          "mt-1 text-right text-xs",
          isOverLimit ? "font-medium text-red-600" : "text-slate-500",
        )}
      >
        {words}/{limit} words
      </p>
    </div>
  );
}
