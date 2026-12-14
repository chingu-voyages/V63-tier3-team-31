import { useEffect, useId, useRef } from "react";

interface UndoCheckInDialogProps {
  attendeeName: string;
  isUndoing: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function UndoCheckInDialog({
  attendeeName,
  isUndoing,
  onConfirm,
  onClose,
}: UndoCheckInDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  const titleId = `${dialogId}-title`;
  const descriptionId = `${dialogId}-description`;

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isUndoing) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isUndoing, onClose]);

  return (
    <div
      className="fixed inset-0 z-110 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isUndoing) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full rounded-t-[30px] bg-card px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-6 shadow-xl sm:max-w-126.25 sm:rounded-xl sm:p-7"
      >
        <h2 id={titleId} className="text-lg font-semibold text-foreground">
          Undo attendee check-in?
        </h2>
        <p id={descriptionId} className="mt-2 text-sm text-muted-foreground">
          Undo the check-in for{" "}
          <span className="font-medium text-foreground">{attendeeName}</span>?
        </p>

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={isUndoing}
            className="h-12 rounded-lg border border-border bg-background px-6 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isUndoing}
            className="h-12 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            {isUndoing ? "Undoing..." : "Undo"}
          </button>
        </div>
      </div>
    </div>
  );
}
