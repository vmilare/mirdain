import type { DatabaseSync, StatementResultingChanges } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import {
  caseInputsSchema,
  decimalTextSchema,
  isoDateSchema,
  pnlLineSchema,
  pnlMonthSchema,
  scenarioNameSchema,
} from "../io/schemas.ts";
import type { ActualEntry } from "../model/actuals.ts";
import type { Decimal } from "../model/decimal.ts";
import type { FrozenProjection } from "../model/freeze.ts";
import type { PnlLine, PnlMonth, RetentionCaseInputs } from "../model/retention-case.ts";
import type { ScenarioName } from "../model/scenarios.ts";

// Frozen versions (F4) and actuals (F5).

export interface StoredFrozenVersion {
  id: number;
  initiativeId: string;
  projection: FrozenProjection;
}

interface FrozenRow {
  id: number;
  initiative_id: string;
  label: string;
  frozen_on: string;
  scenario: ScenarioName;
  inputs: string;
  rows: string;
}

const frozenRowSchema: z.ZodType<FrozenRow> = z.object({
  id: z.number().int(),
  initiative_id: z.string(),
  label: z.string(),
  frozen_on: isoDateSchema,
  scenario: scenarioNameSchema,
  inputs: z.string(),
  rows: z.string(),
});

// Read back as it was frozen: the stored outputs are used as they are, never
// recomputed, because they are what the CFO approved.
function toStoredFrozenVersion(row: FrozenRow): StoredFrozenVersion {
  const inputs: RetentionCaseInputs = caseInputsSchema.parse(JSON.parse(row.inputs));
  const rows: PnlMonth[] = z.array(pnlMonthSchema).parse(JSON.parse(row.rows));
  for (const month of rows) {
    Object.freeze(month);
  }
  const projection: FrozenProjection = Object.freeze({
    label: row.label,
    frozenOn: row.frozen_on,
    scenario: row.scenario,
    inputs: Object.freeze(inputs),
    rows: Object.freeze(rows),
  });
  return { id: row.id, initiativeId: row.initiative_id, projection: projection };
}

export function insertFrozenVersion(database: DatabaseSync, initiativeId: string, projection: FrozenProjection): number {
  const result: StatementResultingChanges = database
    .prepare(
      `INSERT INTO frozen_versions (initiative_id, label, frozen_on, scenario, inputs, rows)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      initiativeId,
      projection.label,
      projection.frozenOn,
      projection.scenario,
      JSON.stringify(projection.inputs),
      JSON.stringify(projection.rows),
    );
  return Number(result.lastInsertRowid);
}

export function listFrozenVersions(database: DatabaseSync, initiativeId: string): StoredFrozenVersion[] {
  const rows: unknown[] = database
    .prepare("SELECT * FROM frozen_versions WHERE initiative_id = ? ORDER BY id")
    .all(initiativeId);
  return rows.map((row: unknown): StoredFrozenVersion => toStoredFrozenVersion(frozenRowSchema.parse(row)));
}

export function readFrozenVersion(database: DatabaseSync, id: number): StoredFrozenVersion | null {
  const row: unknown = database.prepare("SELECT * FROM frozen_versions WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  return toStoredFrozenVersion(frozenRowSchema.parse(row));
}

interface ActualRow {
  month: number;
  line: PnlLine;
  value: Decimal;
}

const actualRowSchema: z.ZodType<ActualRow> = z.object({
  month: z.number().int(),
  line: pnlLineSchema,
  value: decimalTextSchema,
});

// Appends; a correction is a newer row for the same month and line.
export function appendActual(
  database: DatabaseSync,
  initiativeId: string,
  entry: ActualEntry,
  recordedOn: IsoDate,
  recordedBy: string,
): void {
  database
    .prepare(
      `INSERT INTO actuals (initiative_id, month, line, value, recorded_on, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(initiativeId, entry.month, entry.line, entry.value.toString(), recordedOn, recordedBy);
}

// The newest value for each month and line.
export function readLatestActuals(database: DatabaseSync, initiativeId: string): ActualEntry[] {
  const rows: unknown[] = database
    .prepare(
      `SELECT month, line, value FROM actuals AS outer_row
       WHERE initiative_id = ?
         AND id = (SELECT MAX(id) FROM actuals
                   WHERE initiative_id = outer_row.initiative_id
                     AND month = outer_row.month AND line = outer_row.line)
       ORDER BY month, id`,
    )
    .all(initiativeId);
  return rows.map((row: unknown): ActualEntry => actualRowSchema.parse(row));
}
