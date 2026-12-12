import type { ReactNode } from "react";

type SettingsCardProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

/** One titled block of settings inside a section. */
export default function SettingsCard({ title, description, children }: SettingsCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-white p-5 shadow-sm md:p-6">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-5">{children}</div>
    </div>
  );
}
