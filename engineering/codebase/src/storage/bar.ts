import type { DatabaseSync, StatementResultingChanges } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type { BarEstimate, BarException, CompanyBar, ExceptionStatus } from "../domain/bar.ts";
import { isoDateSchema } from "../io/schemas.ts";

// The company's bar, PMs' estimates and exception requests (PRD 03, R10).

const monthsSchema: z.ZodType<number> = z.number().int().min(1);
const exceptionStatusSchema: z.ZodType<ExceptionStatus> = z.enum(["waiting", "approved", "rejected"]);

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

// ---- Exceptions ----

export type NewBarException = Omit<BarException, "id" | "status" | "decidedOn" | "decidedBy" | "note">;

export interface ExceptionDecision {
  status: "approved" | "rejected";
  decidedOn: IsoDate;
  decidedBy: string;
  note: string;
}

interface ExceptionRow {
  id: number;
  feature_id: string;
  payback_months: number;
  reason: string;
  requested_on: string;
  requested_by: string;
  status: ExceptionStatus;
  decided_on: string | null;
  decided_by: string | null;
  note: string;
}

const exceptionRowSchema: z.ZodType<ExceptionRow> = z.object({
  id: z.number().int(),
  feature_id: z.string(),
  payback_months: monthsSchema,
  reason: z.string(),
  requested_on: isoDateSchema,
  requested_by: z.string(),
  status: exceptionStatusSchema,
  decided_on: isoDateSchema.nullable(),
  decided_by: z.string().nullable(),
  note: z.string(),
});

const EXCEPTION_COLUMNS: string =
  "id, feature_id, payback_months, reason, requested_on, requested_by, status, decided_on, decided_by, note";

// Returns the new request's id.
export function insertBarException(database: DatabaseSync, request: NewBarException): number {
  const result: StatementResultingChanges = database
    .prepare(
      `INSERT INTO bar_exceptions (feature_id, payback_months, reason, requested_on, requested_by, status, note)
       VALUES (?, ?, ?, ?, ?, 'waiting', '')`,
    )
    .run(request.featureId, request.paybackMonths, request.reason, request.requestedOn, request.requestedBy);
  return Number(result.lastInsertRowid);
}

// Fills the decision once. `AND status = 'waiting'` makes a second decision
// change nothing, so a decision can never be overwritten; the caller sees
// false and can say so.
export function decideBarException(database: DatabaseSync, id: number, decision: ExceptionDecision): boolean {
  const result: StatementResultingChanges = database
    .prepare(
      `UPDATE bar_exceptions SET status = ?, decided_on = ?, decided_by = ?, note = ?
       WHERE id = ? AND status = 'waiting'`,
    )
    .run(decision.status, decision.decidedOn, decision.decidedBy, decision.note, id);
  return Number(result.changes) === 1;
}

export function readBarException(database: DatabaseSync, id: number): BarException | null {
  const row: unknown = database.prepare(`SELECT ${EXCEPTION_COLUMNS} FROM bar_exceptions WHERE id = ?`).get(id);
  return row === undefined ? null : exceptionFromRow(row);
}

// Every request for a feature, oldest first.
export function readBarExceptions(database: DatabaseSync, featureId: string): BarException[] {
  const rows: unknown[] = database
    .prepare(`SELECT ${EXCEPTION_COLUMNS} FROM bar_exceptions WHERE feature_id = ? ORDER BY id`)
    .all(featureId);
  const exceptions: BarException[] = [];
  for (const row of rows) {
    exceptions.push(exceptionFromRow(row));
  }
  return exceptions;
}

function exceptionFromRow(row: unknown): BarException {
  const parsed: ExceptionRow = exceptionRowSchema.parse(row);
  return {
    id: parsed.id,
    featureId: parsed.feature_id,
    paybackMonths: parsed.payback_months,
    reason: parsed.reason,
    requestedOn: parsed.requested_on,
    requestedBy: parsed.requested_by,
    status: parsed.status,
    decidedOn: parsed.decided_on,
    decidedBy: parsed.decided_by,
    note: parsed.note,
  };
}
