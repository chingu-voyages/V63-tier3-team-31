import { useState } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { getTheme, isThemeAvailable, setTheme, type Theme } from "@/lib/theme";
import SettingsCard from "./SettingsCard";

const options: { value: Theme; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", hint: "Always light", icon: Sun },
  { value: "dark", label: "Dark", hint: "Always dark", icon: Moon },
  { value: "system", label: "System", hint: "Match your device", icon: Monitor },
];

export default function AppearanceSection() {
  const [theme, setSelected] = useState<Theme>(getTheme);

  function choose(value: Theme) {
    setSelected(value);
    setTheme(value);
  }

  return (
    <SettingsCard title="Theme" description="Dark mode is on its way. For now, EventSphere uses the light theme.">
      <fieldset>
        <legend className="sr-only">Theme</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {options.map(({ value, label, hint, icon: Icon }) => {
            const available = isThemeAvailable(value);
            return (
              <label
                key={value}
                className={
                  available
                    ? "flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 transition-colors hover:bg-slate-50 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30"
                    : "flex cursor-not-allowed items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4"
                }
              >
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={theme === value}
                  disabled={!available}
                  onChange={() => choose(value)}
                  className="sr-only"
                />
                <Icon className={`size-5 shrink-0 ${available ? "text-slate-600" : "text-slate-400"}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-medium ${available ? "text-slate-900" : "text-slate-500"}`}>
                    {label}
                  </span>
                  <span className="block text-xs text-slate-500">{hint}</span>
                </span>
                {!available && (
                  <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    Coming soon
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>
    </SettingsCard>
  );
}
