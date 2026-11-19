import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { BarEstimate, CompanyBar } from "../domain/bar.ts";
import { isoDateSchema } from "../io/schemas.ts";

// The company's bar and PMs' estimates (PRD 03, R10).

const monthsSchema: z.ZodType<number> = z.number().int().min(1);

// ---- The company bar ----

interface CompanyBarRow {
  payback_months: number;
  set_on: string;
  set_by: string;
}

const companyBarRowSchema: z.ZodType<CompanyBarRow> = z.object({
  payback_months: monthsSchema,
  set_on: isoDateSchema,
  set_by: z.string(),
});

export function appendCompanyBar(database: DatabaseSync, bar: CompanyBar): void {
  database
    .prepare("INSERT INTO company_bar (payback_months, set_on, set_by) VALUES (?, ?, ?)")
    .run(bar.paybackMonths, bar.setOn, bar.setBy);
}

// The newest, or null if Finance hasn't set one.
export function readCompanyBar(database: DatabaseSync): CompanyBar | null {
  const row: unknown = database.prepare("SELECT payback_months, set_on, set_by FROM company_bar ORDER BY id DESC LIMIT 1").get();
  if (row === undefined) {
    return null;
  }
  const parsed: CompanyBarRow = companyBarRowSchema.parse(row);
  return { paybackMonths: parsed.payback_months, setOn: parsed.set_on, setBy: parsed.set_by };
}

// ---- A PM's estimate ----

interface EstimateRow {
  payback_months: number;
  changed_on: string;
  changed_by: string;
}

const estimateRowSchema: z.ZodType<EstimateRow> = z.object({
  payback_months: monthsSchema,
  changed_on: isoDateSchema,
  changed_by: z.string(),
});

export function appendBarEstimate(database: DatabaseSync, featureId: string, estimate: BarEstimate): void {
  database
    .prepare("INSERT INTO bar_estimates (feature_id, payback_months, changed_on, changed_by) VALUES (?, ?, ?, ?)")
    .run(featureId, estimate.paybackMonths, estimate.changedOn, estimate.changedBy);
}

export function readBarEstimate(database: DatabaseSync, featureId: string): BarEstimate | null {
  const row: unknown = database
    .prepare("SELECT payback_months, changed_on, changed_by FROM bar_estimates WHERE feature_id = ? ORDER BY id DESC LIMIT 1")
    .get(featureId);
  if (row === undefined) {
    return null;
  }
  const parsed: EstimateRow = estimateRowSchema.parse(row);
  return { paybackMonths: parsed.payback_months, changedOn: parsed.changed_on, changedBy: parsed.changed_by };
}
