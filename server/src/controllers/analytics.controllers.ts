import type { Request, Response } from "express";
import type { Db } from "../db/types.js";
import { getHost } from "../middlewares/requireAuth.js";
import {
  loadEventAnalyticsMetrics,
  loadEventAnalyticsReport,
  saveEventAnalyticsReport,
} from "../services/eventAnalytics.service.js";
import { generateEventAnalytics } from "../services/eventAiAnalytics.service.js";
import { validateAnalyticsReport } from "../validators/analyticsReport.validator.js";
import { isUuid } from "../helper/requestValidation.js";

export function createAnalyticsController(db: Db) {
  async function generateEventAnalyticsReport(req: Request, res: Response) {
    const { eventId } = req.params;
    if (typeof eventId !== "string" || !isUuid(eventId)) {
      res.status(400).json({ error: "Event ID must be a valid UUID" });
      return;
    }

    try {
      const result = await generateEventAnalytics(
        db,
        getHost(res).id,
        eventId,
      );

      if (result.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (result.kind === "provider_not_configured") {
        res.status(503).json({ error: "AI analytics is not configured" });
        return;
      }
      if (result.kind === "provider_error") {
        console.error("event analytics provider request failed", {
          provider: process.env.AI_PROVIDER ?? "openai",
          status: result.status ?? null,
          detail: result.detail ?? null,
        });
        const status =
          result.status === 504
            ? 504
            : result.status === 503
              ? 503
              : result.status === 429
                ? 429
                : 502;
        res.status(status).json({
          error: "Could not connect to the AI analytics provider",
        });
        return;
      }
      if (result.kind === "invalid_provider_response") {
        res.status(502).json({ error: "AI provider returned invalid analytics" });
        return;
      }

      res.status(200).json({ report: result.report });
    } catch (error) {
      console.error("generate event analytics report failed", error);
      res.status(500).json({ error: "Could not generate event analytics report" });
    }
  }

  async function saveEventAnalytics(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const result = validateAnalyticsReport(req.body);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const saved = await saveEventAnalyticsReport(
        db,
        getHost(res).id,
        eventId,
        result.value,
      );
      if (saved.kind === "event_not_found") {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.status(200).json({ report: saved.report });
    } catch (error) {
      console.error("save event analytics report failed", error);
      res.status(500).json({ error: "Could not save event analytics report" });
    }
  }

  async function getEventAnalytics(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const report = await loadEventAnalyticsReport(
        db,
        getHost(res).id,
        eventId,
      );
      if (report === null) {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (report === undefined) {
        res.status(404).json({ error: "Analytics report not found" });
        return;
      }

      res.status(200).json({ report });
    } catch (error) {
      console.error("get event analytics report failed", error);
      res.status(500).json({ error: "Could not load event analytics report" });
    }
  }

  async function getEventAnalyticsMetrics(req: Request, res: Response) {
    try {
      const { eventId } = req.params;
      if (typeof eventId !== "string" || !isUuid(eventId)) {
        res.status(400).json({ error: "Event ID must be a valid UUID" });
        return;
      }

      const metrics = await loadEventAnalyticsMetrics(
        db,
        getHost(res).id,
        eventId,
      );
      if (!metrics) {
        res.status(404).json({ error: "Event not found" });
        return;
      }

      res.status(200).json(metrics);
    } catch (error) {
      console.error("get event analytics metrics failed", error);
      res.status(500).json({ error: "Could not load event analytics metrics" });
    }
  }

  return {
    generateEventAnalyticsReport,
    saveEventAnalytics,
    getEventAnalytics,
    getEventAnalyticsMetrics,
  };
}
