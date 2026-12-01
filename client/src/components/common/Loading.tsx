export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-dvh w-full items-center justify-center bg-background"
    >
      <div className="size-16 animate-spin rounded-full border-[6px] border-primary/20 border-t-primary" />

      <span className="sr-only">Loading...</span>
    </div>
  );
}