import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

export default function BackToEventsLink() {
  return (
    <Link
      to="/events"
      className="inline-flex items-center gap-2 text-sm font-medium text-primary transition hover:text-primary/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ArrowLeft className="size-4" />
      Back to Events
    </Link>
  );
}
