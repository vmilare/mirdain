import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { ImplementationStep, StatusChange, StatusSubject } from "../domain/portfolio.ts";
import { implementationStepSchema, isoDateSchema } from "../io/schemas.ts";

// Moves of a feature (or a hypothetical product) between the steps of its
// journey. Only ever added; the newest is current (core principle 2).

interface StatusRow {
  step: ImplementationStep;
  changed_on: string;
  changed_by: string;
  reason: string | null;
}

const statusRowSchema: z.ZodType<StatusRow> = z.object({
  step: implementationStepSchema,
  changed_on: isoDateSchema,
  changed_by: z.string(),
  reason: z.string().nullable(),
});

export function appendStatusChange(
  database: DatabaseSync,
  subject: StatusSubject,
  subjectId: string,
  change: StatusChange,
): void {
  database
    .prepare(
      `INSERT INTO status_changes (subject_kind, subject_id, step, changed_on, changed_by, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(subject, subjectId, change.step, change.changedOn, change.changedBy, change.reason);
}

// Every move, oldest first.
export function readStatusChanges(database: DatabaseSync, subject: StatusSubject, subjectId: string): StatusChange[] {
  const rows: unknown[] = database
    .prepare("SELECT step, changed_on, changed_by, reason FROM status_changes WHERE subject_kind = ? AND subject_id = ? ORDER BY id")
    .all(subject, subjectId);
  const changes: StatusChange[] = [];
  for (const row of rows) {
    const parsed: StatusRow = statusRowSchema.parse(row);
    changes.push({ step: parsed.step, changedOn: parsed.changed_on, changedBy: parsed.changed_by, reason: parsed.reason });
  }
  return changes;
}
