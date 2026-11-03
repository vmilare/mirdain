import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { Initiative } from "../domain/initiative.ts";
import { isoDateSchema } from "../io/schemas.ts";

// A row as SQLite returns it: column names in snake_case.
interface InitiativeRow {
  id: string;
  name: string;
  question: string;
  template: "retention";
  horizon_months: number;
  launch_month: number;
  target_payback_month: number;
  created_on: string;
}

// Rows are outside data too: the file could have been edited by hand or
// written by an older version of the app. So each row is checked before use.
const initiativeRowSchema: z.ZodType<InitiativeRow> = z.object({
  id: z.string(),
  name: z.string(),
  question: z.string(),
  template: z.literal("retention"),
  horizon_months: z.number().int(),
  launch_month: z.number().int(),
  target_payback_month: z.number().int(),
  created_on: isoDateSchema,
});

function toInitiative(row: InitiativeRow): Initiative {
  return {
    id: row.id,
    name: row.name,
    question: row.question,
    template: row.template,
    horizonMonths: row.horizon_months,
    launchMonth: row.launch_month,
    targetPaybackMonth: row.target_payback_month,
    createdOn: row.created_on,
  };
}

export function insertInitiative(database: DatabaseSync, initiative: Initiative): void {
  // "?" placeholders: SQLite inserts the values itself, so text like
  // "'; DROP TABLE ..." is stored as text and never run as SQL.
  database
    .prepare(
      `INSERT INTO initiatives
         (id, name, question, template, horizon_months, launch_month, target_payback_month, created_on)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      initiative.id,
      initiative.name,
      initiative.question,
      initiative.template,
      initiative.horizonMonths,
      initiative.launchMonth,
      initiative.targetPaybackMonth,
      initiative.createdOn,
    );
}

export function readInitiative(database: DatabaseSync, id: string): Initiative | null {
  const row: unknown = database.prepare("SELECT * FROM initiatives WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  return toInitiative(initiativeRowSchema.parse(row));
}

export function listInitiatives(database: DatabaseSync): Initiative[] {
  const rows: unknown[] = database.prepare("SELECT * FROM initiatives ORDER BY created_on, id").all();
  return rows.map((row: unknown): Initiative => toInitiative(initiativeRowSchema.parse(row)));
}
