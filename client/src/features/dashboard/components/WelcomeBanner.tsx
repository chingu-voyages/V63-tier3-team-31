import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface WelcomeBannerProps {
  userName: string;
  onCreateEvent: () => void;
}

export default function WelcomeBanner({
  userName,
  onCreateEvent,
}: WelcomeBannerProps) {
  return (
    <section className="rounded-2xl border border-border bg-[#F2F4FF] p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[24px] font-bold">Welcome, {userName}</h2>
          <p className="body-regular mt-2 text-muted-foreground">
            Here's what's happening with your events.
          </p>
        </div>

        <Button
          onClick={onCreateEvent}
          className="w-full sm:w-auto"
        >
          <Plus className="mr-2 size-4" />
          Create an Event
        </Button>
      </div>
    </section>
  );
}