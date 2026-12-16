import {
  CalendarPlus2,
  Check,
  Play,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { ActivityItem } from "../types";

interface RecentActivitySectionProps {
  activities: ActivityItem[];
}

function getIcon(type: ActivityItem["type"]) {
  switch (type) {
    case "checked_in":
      return (
        <div className="flex size-9 items-center justify-center rounded-full bg-emerald-100">
          <Check className="size-4 text-emerald-600" />
        </div>
      );
    case "attendee_added":
      return (
        <div className="flex size-9 items-center justify-center rounded-full bg-primary/10">
          <UserPlus className="size-4 text-primary" />
        </div>
      );
    case "status_changed":
      return (
        <div className="flex size-9 items-center justify-center rounded-full bg-emerald-100">
          <Play className="size-4 text-emerald-600" />
        </div>
      );
    case "event_created":
      return (
        <div className="flex size-9 items-center justify-center rounded-full bg-primary/10">
          <CalendarPlus2 className="size-4 text-primary" />
        </div>
      );
    case "event_removed":
      return (
        <div className="flex size-9 items-center justify-center rounded-full bg-red-100">
          <Trash2 className="size-4 text-red-600" />
        </div>
      );
  }
}

export default function RecentActivitySection({
  activities,
}: RecentActivitySectionProps) {
  return (
    <section className="space-y-4">
      <h2>Recent activity</h2>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        {activities.length === 0 ? (
          <p className="body-medium text-muted-foreground">
            No activity yet.
          </p>
        ) : (
          <div className="space-y-4">
            {activities.slice(0, 5).map((activity) => (
              <div
                key={activity.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {getIcon(activity.type)}
                  <p className="body-medium truncate">{activity.text}</p>
                </div>

                <span className="caption-text shrink-0 text-muted-foreground">
                  {activity.timeLabel}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}