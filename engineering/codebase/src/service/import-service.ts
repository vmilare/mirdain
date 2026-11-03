import type { DatabaseSync } from "node:sqlite";
import type { Assumption, IsoDate } from "../domain/assumption.ts";
import type { ImportedAssumption } from "../io/excel.ts";
import { readAssumption } from "../storage/assumptions.ts";
import { inTransaction } from "../storage/database.ts";
import { changeAssumption, requireInitiative } from "./case-service.ts";

// Excel import of assumption values (F16, baseline import). Each imported
// row becomes a new revision with source "import"; the previous value stays
// in the history (core principle 2). A new assumption gets placeholder
// grounding and low confidence until someone adds evidence.

const TO_DEFINE: string = "To define";

export function importAssumptions(
  database: DatabaseSync,
  initiativeId: string,
  rows: ImportedAssumption[],
  importedBy: string,
  today: IsoDate,
): number {
  requireInitiative(database, initiativeId);
  inTransaction(database, (): void => {
    for (const row of rows) {
      importOne(database, initiativeId, row, importedBy, today);
    }
  });
  return rows.length;
}

function importOne(
  database: DatabaseSync,
  initiativeId: string,
  row: ImportedAssumption,
  importedBy: string,
  today: IsoDate,
): void {
  const existing: Assumption | null = readAssumption(database, initiativeId, row.key);
  changeAssumption(
    database,
    initiativeId,
    row.key,
    {
      customer: existing?.customer ?? TO_DEFINE,
      need: existing?.need ?? TO_DEFINE,
      values: row.values,
      confidence: existing?.current.confidence ?? "low",
      owner: existing?.current.owner ?? importedBy,
      reason: "Imported from Excel",
      source: "import",
    },
    importedBy,
    today,
  );
}
