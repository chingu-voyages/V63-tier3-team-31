import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DashboardErrorStateProps {
  onRetry: () => void;
  isRetrying?: boolean;
}

export default function DashboardErrorState({
  onRetry,
  isRetrying = false,
}: DashboardErrorStateProps) {
  return (
    <section
      role="alert"
      className="flex min-h-87.5 flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm"
    >
      {/* Warning icon */}
      <div className="mb-8 flex size-22.5 items-center justify-center rounded-[24px] bg-amber-50">
        <AlertTriangle
          className="size-11 text-amber-600"
          strokeWidth={1.8}
        />
      </div>

      {/* Error message */}
      <h2 className="max-w-xl text-xl font-semibold text-foreground sm:text-2xl">
        Something went wrong. Please try again later
      </h2>

      {/* Retry button */}
      <Button
        type="button"
        onClick={onRetry}
        disabled={isRetrying}
        className="mt-10 h-12 min-w-47.5 text-lg"
      >
        {isRetrying ? "Retrying..." : "Retry"}
      </Button>
    </section>
  );
}