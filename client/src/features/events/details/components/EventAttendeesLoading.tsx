export default function EventAttendeesLoading() {
  return (
    <div
      role="status"
      aria-label="Loading attendees"
      className="animate-pulse space-y-3 rounded-xl border border-border bg-card p-4"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="grid h-8 grid-cols-4 gap-5 rounded bg-muted"
        />
      ))}
      <span className="sr-only">Loading attendees</span>
    </div>
  );
}
