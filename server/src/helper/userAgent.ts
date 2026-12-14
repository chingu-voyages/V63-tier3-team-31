export interface DeviceInfo {
  browser: string;
  os: string;
}

// Order matters: Edge and Opera also say "Chrome", Chrome also says "Safari".
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
];

function match(userAgent: string, rules: [RegExp, string][]) {
  return rules.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "Unknown";
}

/** A rough, human-readable browser and OS from a User-Agent header. */
export function describeUserAgent(userAgent: string | null): DeviceInfo {
  if (!userAgent) return { browser: "Unknown", os: "Unknown" };
  return { browser: match(userAgent, BROWSERS), os: match(userAgent, SYSTEMS) };
}
