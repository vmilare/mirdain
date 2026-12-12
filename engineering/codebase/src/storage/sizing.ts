import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { ScenarioValues } from "../domain/assumption.ts";
import type { LeverId } from "../domain/levers.ts";
import { targetKey } from "../domain/sizing.ts";
import type { CostKind, CostLineRecord, DriverGoalRecord, Factor, FactorValuesRecord, Frame, RolloutRecord, SizingSource, SizingTarget } from "../domain/sizing.ts";
import { confidenceSchema, decimalTextSchema, isoDateSchema, leverIdSchema, scenarioValuesSchema } from "../io/schemas.ts";
import type { Decimal } from "../model/decimal.ts";

// Value sizing's records (PRD 05, section R). Three tables, all only ever
// added to (core principle 2): the newest row is current, the older ones
// are the history.
//
// A goal or cost line keeps its details (frame, months, reasons) as one
// JSON text column: they're read and written together, and zod checks the
// shape on the way back, so a row written by an older version of the code
// fails loudly instead of slipping a wrong shape into the model.

// ---------- Shapes on disk ----------

const sourceSchema: z.ZodType<SizingSource> = z.enum(["default", "pm", "analyst"]);

const factorSchema: z.ZodType<Factor> = z.object({
  id: z.string(),
  name: z.string(),
  unit: z.enum(["share", "count", "brl", "rate", "customers"]),
  why: z.string(),
});

export const frameSchema: z.ZodType<Frame> = z.object({ factors: z.array(factorSchema) });

const costKindSchema: z.ZodType<CostKind> = z.enum(["per-customer", "monthly", "one-off"]);

// What a target row's JSON holds: a driver's goal or a cost line. The
// `kind` field tells them apart (a discriminated union).
interface StoredTarget {
  value: Decimal;
  byMonth: number;
  setBy: string;
  setOn: string;
}

type TargetDetails =
  | { kind: "driver"; frame: Frame; frameSource: SizingSource; settleMonths: number | null; bandReason: string | null; target: StoredTarget | null }
  | { kind: "cost"; name: string; costKind: CostKind; frame: Frame; month: number | null; endMonth: number | null; removed: boolean; source: SizingSource };

const targetDetailsSchema: z.ZodType<TargetDetails, unknown> = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("driver"),
    frame: frameSchema,
    frameSource: sourceSchema,
    settleMonths: z.number().int().nullable(),
    bandReason: z.string().nullable(),
    // Rows written before targets existed have none.
    target: z.object({ value: decimalTextSchema, byMonth: z.number().int(), setBy: z.string(), setOn: isoDateSchema }).nullable().default(null),
  }),
  z.object({
    kind: z.literal("cost"),
    name: z.string(),
    costKind: costKindSchema,
    frame: frameSchema,
    month: z.number().int().nullable(),
    // Rows written before monthly costs could end have none.
    endMonth: z.number().int().nullable().default(null),
    removed: z.boolean(),
    source: sourceSchema,
  }),
]);

interface TargetRow {
  target: string;
  details: string;
  reason: string;
  changed_on: string;
  changed_by: string;
}

const targetRowSchema: z.ZodType<TargetRow> = z.object({
  target: z.string(),
  details: z.string(),
  reason: z.string(),
  changed_on: isoDateSchema,
  changed_by: z.string(),
});

// ---------- The rollout ----------

interface RolloutRow {
  launch_month: number;
  adoption_months: number;
  source: SizingSource;
  reason: string;
  changed_on: string;
  changed_by: string;
}

const rolloutRowSchema: z.ZodType<RolloutRow> = z.object({
  launch_month: z.number().int(),
  adoption_months: z.number().int(),
  source: sourceSchema,
  reason: z.string(),
  changed_on: isoDateSchema,
  changed_by: z.string(),
});

export function appendRollout(database: DatabaseSync, featureId: string, rollout: RolloutRecord): void {
  database
    .prepare("INSERT INTO sizing_rollout (feature_id, launch_month, adoption_months, source, reason, changed_on, changed_by) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(featureId, rollout.launchMonth, rollout.adoptionMonths, rollout.source, rollout.reason, rollout.changedOn, rollout.changedBy);
}

// Newest last.
export function readRollouts(database: DatabaseSync, featureId: string): RolloutRecord[] {
  const rows: unknown[] = database
    .prepare("SELECT launch_month, adoption_months, source, reason, changed_on, changed_by FROM sizing_rollout WHERE feature_id = ? ORDER BY id")
    .all(featureId);
  const rollouts: RolloutRecord[] = [];
  for (const row of rows) {
    const parsed: RolloutRow = rolloutRowSchema.parse(row);
    rollouts.push({
      launchMonth: parsed.launch_month,
      adoptionMonths: parsed.adoption_months,
      source: parsed.source,
      reason: parsed.reason,
      changedOn: parsed.changed_on,
      changedBy: parsed.changed_by,
    });
  }
  return rollouts;
}

// ---------- Goals and cost lines ----------

export function appendDriverGoal(database: DatabaseSync, featureId: string, goal: DriverGoalRecord): void {
  const details: TargetDetails = {
    kind: "driver",
    frame: goal.frame,
    frameSource: goal.frameSource,
    settleMonths: goal.settleMonths,
    bandReason: goal.bandReason,
    target: goal.target,
  };
  insertTarget(database, featureId, targetKey({ kind: "driver", lever: goal.lever }), details, goal.reason, goal.changedOn, goal.changedBy);
}

export function appendCostLine(database: DatabaseSync, featureId: string, cost: CostLineRecord): void {
  const details: TargetDetails = {
    kind: "cost",
    name: cost.name,
    costKind: cost.kind,
    frame: cost.frame,
    month: cost.month,
    endMonth: cost.endMonth,
    removed: cost.removed,
    source: cost.source,
  };
  insertTarget(database, featureId, targetKey({ kind: "cost", id: cost.id }), details, cost.reason, cost.changedOn, cost.changedBy);
}

// Each driver's goal, newest row per driver.
export function readDriverGoals(database: DatabaseSync, featureId: string): Map<LeverId, DriverGoalRecord> {
  const goals: Map<LeverId, DriverGoalRecord> = new Map<LeverId, DriverGoalRecord>();
  for (const row of readTargetRows(database, featureId)) {
    const details: TargetDetails = targetDetailsSchema.parse(JSON.parse(row.details));
    if (details.kind !== "driver") {
      continue;
    }
    const lever: LeverId = leverIdSchema.parse(row.target.slice("driver:".length));
    goals.set(lever, {
      lever: lever,
      frame: details.frame,
      frameSource: details.frameSource,
      settleMonths: details.settleMonths,
      bandReason: details.bandReason,
      target: details.target,
      reason: row.reason,
      changedOn: row.changed_on,
      changedBy: row.changed_by,
    });
  }
  return goals;
}

// Each cost line, newest row per line, removed ones included (the caller
// skips them), in the order they were first added.
export function readCostLines(database: DatabaseSync, featureId: string): CostLineRecord[] {
  const lines: Map<string, CostLineRecord> = new Map<string, CostLineRecord>();
  for (const row of readTargetRows(database, featureId)) {
    const details: TargetDetails = targetDetailsSchema.parse(JSON.parse(row.details));
    if (details.kind !== "cost") {
      continue;
    }
    const id: string = row.target.slice("cost:".length);
    lines.set(id, {
      id: id,
      name: details.name,
      kind: details.costKind,
      frame: details.frame,
      month: details.month,
      endMonth: details.endMonth,
      removed: details.removed,
      source: details.source,
      reason: row.reason,
      changedOn: row.changed_on,
      changedBy: row.changed_by,
    });
  }
  return Array.from(lines.values());
}

function insertTarget(database: DatabaseSync, featureId: string, target: string, details: TargetDetails, reason: string, changedOn: string, changedBy: string): void {
  database
    .prepare("INSERT INTO sizing_targets (feature_id, target, details, reason, changed_on, changed_by) VALUES (?, ?, ?, ?, ?, ?)")
    .run(featureId, target, JSON.stringify(details), reason, changedOn, changedBy);
}

function readTargetRows(database: DatabaseSync, featureId: string): TargetRow[] {
  const rows: unknown[] = database
    .prepare("SELECT target, details, reason, changed_on, changed_by FROM sizing_targets WHERE feature_id = ? ORDER BY id")
    .all(featureId);
  const parsed: TargetRow[] = [];
  for (const row of rows) {
    parsed.push(targetRowSchema.parse(row));
  }
  return parsed;
}

// ---------- Factor values ----------

interface ValuesRow {
  target: string;
  factor_id: string;
  values: string;
  confidence: FactorValuesRecord["confidence"];
  source: FactorValuesRecord["source"];
  owner: string;
  reason: string;
  cites: string;
  changed_on: string;
  changed_by: string;
}

const valuesRowSchema: z.ZodType<ValuesRow> = z.object({
  target: z.string(),
  factor_id: z.string(),
  values: z.string(),
  confidence: confidenceSchema,
  source: z.enum(["manual", "AI suggestion"]),
  owner: z.string(),
  reason: z.string(),
  cites: z.string(),
  changed_on: isoDateSchema,
  changed_by: z.string(),
});

const citesSchema: z.ZodType<number[]> = z.array(z.number().int());

export function appendFactorValues(database: DatabaseSync, featureId: string, record: FactorValuesRecord): void {
  const values: Record<string, string> = {
    pessimistic: record.values.pessimistic.toString(),
    base: record.values.base.toString(),
    optimistic: record.values.optimistic.toString(),
  };
  database
    .prepare(
      "INSERT INTO sizing_values (feature_id, target, factor_id, \"values\", confidence, source, owner, reason, cites, changed_on, changed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .run(
      featureId,
      targetKey(record.target),
      record.factorId,
      JSON.stringify(values),
      record.confidence,
      record.source,
      record.owner,
      record.reason,
      JSON.stringify(record.cites),
      record.changedOn,
      record.changedBy,
    );
}

// Every revision, oldest first: the caller keeps the newest per factor and
// shows the rest as history.
export function readFactorValues(database: DatabaseSync, featureId: string): FactorValuesRecord[] {
  const rows: unknown[] = database
    .prepare(
      "SELECT target, factor_id, \"values\", confidence, source, owner, reason, cites, changed_on, changed_by FROM sizing_values WHERE feature_id = ? ORDER BY id",
    )
    .all(featureId);
  const records: FactorValuesRecord[] = [];
  for (const row of rows) {
    const parsed: ValuesRow = valuesRowSchema.parse(row);
    const values: ScenarioValues = scenarioValuesSchema.parse(JSON.parse(parsed.values));
    records.push({
      target: parseTarget(parsed.target),
      factorId: parsed.factor_id,
      values: values,
      confidence: parsed.confidence,
      source: parsed.source,
      owner: parsed.owner,
      reason: parsed.reason,
      cites: citesSchema.parse(JSON.parse(parsed.cites)),
      changedOn: parsed.changed_on,
      changedBy: parsed.changed_by,
    });
  }
  return records;
}

function parseTarget(key: string): SizingTarget {
  if (key.startsWith("driver:")) {
    return { kind: "driver", lever: leverIdSchema.parse(key.slice("driver:".length)) };
  }
  if (key.startsWith("cost:")) {
    return { kind: "cost", id: key.slice("cost:".length) };
  }
  throw new Error(`Unknown sizing target "${key}"`);
}
