import type { AnalyticsReportContent } from "../db/schema/analyticsReports.js";

export type AnalyticsReportValidationResult =
  | { ok: true; value: AnalyticsReportContent }
  | { ok: false; error: string };

function validateStringList(
  value: unknown,
  minimum: number,
  maximum: number,
) {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    return null;
  }

  const items: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") return null;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 1000) return null;
    items.push(trimmed);
  }
  return items;
}

export function validateAnalyticsReport(
  body: unknown,
): AnalyticsReportValidationResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid analytics report" };
  }

  const input = body as Record<string, unknown>;
  if (typeof input.summary !== "string") {
    return { ok: false, error: "Summary is required" };
  }

  const summary = input.summary.trim();
  if (!summary || summary.length > 3000) {
    return { ok: false, error: "Summary must be between 1 and 3000 characters" };
  }

  const insights = validateStringList(input.insights, 1, 4);
  if (!insights) {
    return {
      ok: false,
      error: "Insights must contain 1 to 4 text items",
    };
  }

  const recommendations = validateStringList(
    input.recommendations,
    1,
    3,
  );
  if (!recommendations) {
    return {
      ok: false,
      error: "Recommendations must contain 1 to 3 text items",
    };
  }

  return {
    ok: true,
    value: { summary, insights, recommendations },
  };
}
