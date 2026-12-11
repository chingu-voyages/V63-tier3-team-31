import { useEffect, useRef } from "react";
import { CalendarX2 } from "lucide-react";

type CancelEventDialogProps = {
  eventName: string;
  isCancelling: boolean;
  error: string;
  onConfirm: () => void;
  onClose: () => void;
};

/** Asks the Host to confirm cancelling an Event. Stays open, showing `error`, when it fails. */
export default function CancelEventDialog({
  eventName,
  isCancelling,
  error,
  onConfirm,
  onClose,
}: CancelEventDialogProps) {
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    keepRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isCancelling) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isCancelling, onClose]);

  return (
    <div
      className="fixed inset-0 z-110 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isCancelling) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cancel-event-title"
        aria-describedby="cancel-event-description"
        className="w-full rounded-t-[30px] bg-card px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3 shadow-xl sm:max-w-126.25 sm:rounded-xl sm:p-7"
      >
        {/* Mobile drag handle */}
        <div className="mx-auto mb-6 h-1.5 w-16 rounded-full bg-muted sm:hidden" />

        <div className="flex items-start gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <CalendarX2 className="size-5 text-destructive" />
          </div>
          <div className="min-w-0">
            <h2 id="cancel-event-title" className="text-lg font-semibold text-foreground">
              Cancel this event?
            </h2>
            <p id="cancel-event-description" className="mt-1 text-sm text-muted-foreground">
              <span className="font-medium wrap-break-word text-foreground">"{eventName}"</span>{" "}
              will be marked as cancelled. Its details and attendee list are kept. This
              can't be undone.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button
            ref={keepRef}
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="h-12 rounded-lg border border-border bg-background px-6 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            Keep event
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isCancelling}
            className="h-12 rounded-lg bg-destructive px-6 text-sm font-medium text-white hover:bg-destructive/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-destructive/40 disabled:opacity-50"
          >
            {isCancelling ? "Cancelling..." : "Cancel event"}
          </button>
        </div>
      </div>
    </div>
  );
}
