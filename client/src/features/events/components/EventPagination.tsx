import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

const limitOptions = [10, 20, 50];

interface EventPaginationProps {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  isFetching: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export default function EventPagination({
  page,
  limit,
  totalItems,
  totalPages,
  isFetching,
  onPageChange,
  onLimitChange,
}: EventPaginationProps) {
  if (totalItems === 0) {
    return null;
  }

  const firstItem = (page - 1) * limit + 1;
  const lastItem = Math.min(page * limit, totalItems);
  const canGoPrevious = page > 1 && !isFetching;
  const canGoNext = page < totalPages && !isFetching;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="body-regular text-muted-foreground">
        Showing {firstItem}–{lastItem} of {totalItems}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <label className="body-regular flex items-center gap-2 text-muted-foreground">
          Rows per page
          <select
            value={limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
            className="h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-3 focus:ring-ring/20"
          >
            {limitOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            disabled={!canGoPrevious}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="size-4" />
          </Button>

          <span className="body-medium min-w-24 text-center text-muted-foreground">
            Page {page} of {Math.max(totalPages, 1)}
          </span>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            disabled={!canGoNext}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
