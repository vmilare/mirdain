import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { AppliedChange, ClosedReason, GapClosure } from "../domain/missing.ts";
import { assumptionKeySchema, isoDateSchema, scenarioValuesSchema } from "../io/schemas.ts";

// How an accepted gap left "what's still missing", and the analysis behind
// it (PRD 03, R7). One row per gap at most: suggestion_id is UNIQUE, and
// INSERT OR IGNORE keeps the first closing, so a gap can't be closed twice.

interface ClosureRow {
  suggestion_id: number;
  reason: ClosedReason;
  finding: string;
  source: string;
  applied: string;
  closed_on: string;
  closed_by: string;
}

const closureRowSchema: z.ZodType<ClosureRow> = z.object({
  suggestion_id: z.number().int(),
  reason: z.enum(["applied", "noted", "screen-attached", "not-designed"]),
  finding: z.string(),
  source: z.string(),
  applied: z.string(),
  closed_on: isoDateSchema,
  closed_by: z.string(),
});

const appliedSchema: z.ZodType<AppliedChange> = z.object({
  key: assumptionKeySchema,
  before: scenarioValuesSchema,
  after: scenarioValuesSchema,
});

export function insertGapClosure(database: DatabaseSync, suggestionId: number, closure: GapClosure): void {
  // Decimals become exact text through their toJSON().
  const applied: string = closure.applied === null ? "" : JSON.stringify(closure.applied);
  database
    .prepare(
      `INSERT OR IGNORE INTO gap_closures (suggestion_id, reason, finding, source, applied, closed_on, closed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(suggestionId, closure.reason, closure.finding, closure.source, applied, closure.closedOn, closure.closedBy);
}

// Every closing for one case's suggestions, by suggestion id.
export function readGapClosures(database: DatabaseSync, initiativeId: string): Map<number, GapClosure> {
  const rows: unknown[] = database
    .prepare(
      `SELECT gap_closures.suggestion_id, gap_closures.reason, gap_closures.finding, gap_closures.source,
              gap_closures.applied, gap_closures.closed_on, gap_closures.closed_by
       FROM gap_closures JOIN suggestions ON suggestions.id = gap_closures.suggestion_id
       WHERE suggestions.initiative_id = ?`,
    )
    .all(initiativeId);
  const closures: Map<number, GapClosure> = new Map<number, GapClosure>();
  for (const row of rows) {
    const parsed: ClosureRow = closureRowSchema.parse(row);
    closures.set(parsed.suggestion_id, {
      reason: parsed.reason,
      finding: parsed.finding,
      source: parsed.source,
      applied: parsed.applied === "" ? null : appliedSchema.parse(JSON.parse(parsed.applied)),
      closedOn: parsed.closed_on,
      closedBy: parsed.closed_by,
    });
  }
  return closures;
}
