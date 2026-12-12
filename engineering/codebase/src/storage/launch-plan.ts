import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { isLeverId } from "../domain/levers.ts";
import type { LeverId } from "../domain/levers.ts";
import type { LaunchPlanValue } from "../domain/launch-plan.ts";
import { confidenceSchema, isoDateSchema } from "../io/schemas.ts";
import { decimalFromString } from "../model/decimal.ts";

// A new product's launch plan (PRD 08, R2). Only ever added: each lever's
// newest value counts, and the earlier ones stay as its history.

interface PlanRow {
  lever_id: string;
  value: string;
  source: string;
  confidence: LaunchPlanValue["confidence"];
  entered_by: string;
  entered_on: string;
}

const planRowSchema: z.ZodType<PlanRow> = z.object({
  lever_id: z.string(),
  value: z.string(),
  source: z.string(),
  confidence: confidenceSchema,
  entered_by: z.string(),
  entered_on: isoDateSchema,
});

export function insertLaunchPlanValue(database: DatabaseSync, productId: string, value: LaunchPlanValue): void {
  database
    .prepare("INSERT INTO product_launch_plan (product_id, lever_id, value, source, confidence, entered_by, entered_on) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(productId, value.lever, value.value.toString(), value.source, value.confidence, value.enteredBy, value.enteredOn);
}

// Every value entered, oldest first.
export function readLaunchPlanHistory(database: DatabaseSync, productId: string): LaunchPlanValue[] {
  const rows: unknown[] = database
    .prepare("SELECT lever_id, value, source, confidence, entered_by, entered_on FROM product_launch_plan WHERE product_id = ? ORDER BY id")
    .all(productId);
  const values: LaunchPlanValue[] = [];
  for (const row of rows) {
    const parsed: PlanRow = planRowSchema.parse(row);
    if (isLeverId(parsed.lever_id)) {
      values.push({
        lever: parsed.lever_id,
        value: decimalFromString(parsed.value),
        source: parsed.source,
        confidence: parsed.confidence,
        enteredBy: parsed.entered_by,
        enteredOn: parsed.entered_on,
      });
    }
  }
  return values;
}

// Each lever's newest value.
export function readLaunchPlan(database: DatabaseSync, productId: string): Map<LeverId, LaunchPlanValue> {
  const current: Map<LeverId, LaunchPlanValue> = new Map<LeverId, LaunchPlanValue>();
  for (const value of readLaunchPlanHistory(database, productId)) {
    current.set(value.lever, value);
  }
  return current;
}
