import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { ClosedReason, GapClosure } from "../domain/missing.ts";
import { isoDateSchema } from "../io/schemas.ts";

// When and why an accepted gap left "what's still missing" (PRD 03, R7).
// One row per gap at most: suggestion_id is UNIQUE, and INSERT OR IGNORE
// keeps the first closing, so a gap can't be closed twice.

interface ClosureRow {
  suggestion_id: number;
  reason: ClosedReason;
  closed_on: string;
  closed_by: string;
}

const closureRowSchema: z.ZodType<ClosureRow> = z.object({
  suggestion_id: z.number().int(),
  reason: z.enum(["done", "screen-attached", "not-designed"]),
  closed_on: isoDateSchema,
  closed_by: z.string(),
});

export function insertGapClosure(database: DatabaseSync, suggestionId: number, closure: GapClosure): void {
  database
    .prepare("INSERT OR IGNORE INTO gap_closures (suggestion_id, reason, closed_on, closed_by) VALUES (?, ?, ?, ?)")
    .run(suggestionId, closure.reason, closure.closedOn, closure.closedBy);
}

// Every closing for one case's suggestions, by suggestion id.
export function readGapClosures(database: DatabaseSync, initiativeId: string): Map<number, GapClosure> {
  const rows: unknown[] = database
    .prepare(
      `SELECT gap_closures.suggestion_id, gap_closures.reason, gap_closures.closed_on, gap_closures.closed_by
       FROM gap_closures JOIN suggestions ON suggestions.id = gap_closures.suggestion_id
       WHERE suggestions.initiative_id = ?`,
    )
    .all(initiativeId);
  const closures: Map<number, GapClosure> = new Map<number, GapClosure>();
  for (const row of rows) {
    const parsed: ClosureRow = closureRowSchema.parse(row);
    closures.set(parsed.suggestion_id, { reason: parsed.reason, closedOn: parsed.closed_on, closedBy: parsed.closed_by });
  }
  return closures;
}
