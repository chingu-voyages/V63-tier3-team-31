export type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "eventsphere-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Themes Hosts can pick today. Dark (and System, which can resolve to dark) are "coming soon":
 * most screens are only styled for light so far. Add them here once dark styles exist.
 */
const AVAILABLE_THEMES: ReadonlySet<Theme> = new Set<Theme>(["light"]);

export function isThemeAvailable(theme: Theme) {
  return AVAILABLE_THEMES.has(theme);
}

/** This browser's chosen theme, falling back to light for anything not available yet. */
export function getTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isTheme(stored) && isThemeAvailable(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

function prefersDark() {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

/** Puts the `dark` class on <html> when the theme (or the device, for "system") is dark. */
export function applyTheme(theme: Theme = getTheme()) {
  const dark = theme === "dark" || (theme === "system" && prefersDark());
  document.documentElement.classList.toggle("dark", dark);
}

/** Saves the theme for this browser and applies it right away. */
export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the theme still applies for this visit.
  }
  applyTheme(theme);
}

/** Applies the saved theme at startup and keeps "system" in sync with the device. */
export function initTheme() {
  applyTheme();
  if (typeof window.matchMedia !== "function") return;
  window.matchMedia(DARK_QUERY).addEventListener("change", () => {
    if (getTheme() === "system") applyTheme("system");
  });
}
