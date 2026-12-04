import type { ReactNode } from "react";

interface SummaryCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  iconWrapperClassName?: string;
}

export default function SummaryCard({
  label,
  value,
  icon,
  iconWrapperClassName = "bg-muted",
}: SummaryCardProps) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[20px] font-bold sm:text-[24px]">{value}</p>
          <p className="body-medium mt-2 text-muted-foreground">{label}</p>
        </div>

        <div
          className={`flex size-11 items-center justify-center rounded-xl ${iconWrapperClassName}`}
        >
          {icon}
        </div>
      </div>
    </article>
  );
}