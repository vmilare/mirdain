import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import { isoDateSchema } from "../io/schemas.ts";
import { PRODUCT_LINES } from "../model/company/statements.ts";
import type { ProductLine } from "../model/company/statements.ts";

// Where each feature's money lands on its product's P&L (founder,
// 2026-12-04, "4B"). Only ever added; the newest choice counts.

export interface StoredLanding {
  revenueLineId: string | null;
  costCategory: ProductLine;
  costLineId: string | null;
  decidedOn: IsoDate;
  decidedBy: string;
}

interface LandingRow {
  revenue_line_id: string | null;
  cost_category: ProductLine;
  cost_line_id: string | null;
  decided_on: string;
  decided_by: string;
}

const landingRowSchema: z.ZodType<LandingRow> = z.object({
  revenue_line_id: z.string().nullable(),
  cost_category: z.enum(PRODUCT_LINES),
  cost_line_id: z.string().nullable(),
  decided_on: isoDateSchema,
  decided_by: z.string(),
});

export function insertLanding(database: DatabaseSync, featureId: string, landing: StoredLanding): void {
  database
    .prepare("INSERT INTO feature_line_landings (feature_id, revenue_line_id, cost_category, cost_line_id, decided_on, decided_by) VALUES (?, ?, ?, ?, ?, ?)")
    .run(featureId, landing.revenueLineId, landing.costCategory, landing.costLineId, landing.decidedOn, landing.decidedBy);
}

export function readLatestLanding(database: DatabaseSync, featureId: string): StoredLanding | null {
  const row: unknown = database
    .prepare("SELECT revenue_line_id, cost_category, cost_line_id, decided_on, decided_by FROM feature_line_landings WHERE feature_id = ? ORDER BY id DESC LIMIT 1")
    .get(featureId);
  if (row === undefined) {
    return null;
  }
  const parsed: LandingRow = landingRowSchema.parse(row);
  return { revenueLineId: parsed.revenue_line_id, costCategory: parsed.cost_category, costLineId: parsed.cost_line_id, decidedOn: parsed.decided_on, decidedBy: parsed.decided_by };
}
