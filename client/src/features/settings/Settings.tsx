import { useNavigate, useParams } from "react-router";
import AccountSection from "./components/AccountSection";
import AppearanceSection from "./components/AppearanceSection";
import ProfileSection from "./components/ProfileSection";
import SecuritySection from "./components/SecuritySection";

const sections = [
  { id: "profile", label: "Profile" },
  { id: "account", label: "Account" },
  { id: "security", label: "Security" },
  { id: "appearance", label: "Appearance" },
] as const;

type SectionId = (typeof sections)[number]["id"];

function isSectionId(value: string | undefined): value is SectionId {
  return sections.some((section) => section.id === value);
}

export default function Settings() {
  const { section } = useParams();
  const navigate = useNavigate();
  const active: SectionId = isSectionId(section) ? section : "profile";
  const activeLabel = sections.find((s) => s.id === active)!.label;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>

      <div
        role="tablist"
        aria-label="Settings sections"
        className="mt-6 flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-border"
      >
        {sections.map(({ id, label }) => {
          const selected = id === active;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={selected}
              aria-controls={`settings-panel-${id}`}
              onClick={() => navigate(`/settings/${id}`)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                selected
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <section
        role="tabpanel"
        id={`settings-panel-${active}`}
        aria-labelledby={`settings-tab-${active}`}
        className="mt-6 space-y-6"
      >
        <h2 className="sr-only">{activeLabel}</h2>
        {active === "profile" && <ProfileSection />}
        {active === "account" && <AccountSection />}
        {active === "security" && <SecuritySection />}
        {active === "appearance" && <AppearanceSection />}
      </section>
    </div>
  );
}
