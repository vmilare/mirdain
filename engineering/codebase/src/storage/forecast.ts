import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { ForecastDecision } from "../domain/forecast.ts";
import { isoDateSchema } from "../io/schemas.ts";

// The company forecast's decisions, per feature (founder, 2026-12-04).
// Only ever added; the newest is current.

interface ForecastRow {
  included: number;
  version: number | null;
  decided_on: string;
  decided_by: string;
}

const forecastRowSchema: z.ZodType<ForecastRow> = z.object({
  included: z.number().int(),
  version: z.number().int().nullable(),
  decided_on: isoDateSchema,
  decided_by: z.string(),
});

export function insertForecastDecision(database: DatabaseSync, featureId: string, decision: ForecastDecision): void {
  database
    .prepare("INSERT INTO feature_forecast (feature_id, included, version, decided_on, decided_by) VALUES (?, ?, ?, ?, ?)")
    .run(featureId, decision.included ? 1 : 0, decision.version, decision.decidedOn, decision.decidedBy);
}

// Oldest first.
export function readForecastDecisions(database: DatabaseSync, featureId: string): ForecastDecision[] {
  const rows: unknown[] = database.prepare("SELECT included, version, decided_on, decided_by FROM feature_forecast WHERE feature_id = ? ORDER BY id").all(featureId);
  const decisions: ForecastDecision[] = [];
  for (const row of rows) {
    const parsed: ForecastRow = forecastRowSchema.parse(row);
    decisions.push({ included: parsed.included === 1, version: parsed.version, decidedOn: parsed.decided_on, decidedBy: parsed.decided_by });
  }
  return decisions;
}
