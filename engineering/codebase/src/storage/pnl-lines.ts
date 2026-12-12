import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type { LineProposal, PnlLine } from "../domain/pnl-lines.ts";
import { isoDateSchema } from "../io/schemas.ts";
import { PRODUCT_LINES } from "../model/company/statements.ts";
import type { ProductLine } from "../model/company/statements.ts";

// The products' own P&L lines (founder, 2026-12-04): each proposal, and
// Finance's decision on it. Only ever added.

interface LineRow {
  id: number;
  product_id: string;
  name: string;
  category: ProductLine;
  reason: string;
  proposed_on: string;
  proposed_by: string;
  accepted: number | null;
  note: string | null;
  decided_on: string | null;
  decided_by: string | null;
}

const lineRowSchema: z.ZodType<LineRow> = z.object({
  id: z.number().int(),
  product_id: z.string(),
  name: z.string(),
  category: z.enum(PRODUCT_LINES),
  reason: z.string(),
  proposed_on: isoDateSchema,
  proposed_by: z.string(),
  accepted: z.number().int().nullable(),
  note: z.string().nullable(),
  decided_on: isoDateSchema.nullable(),
  decided_by: z.string().nullable(),
});

export function insertLineProposal(database: DatabaseSync, productId: string, proposal: LineProposal, on: IsoDate, by: string): string {
  const result: { lastInsertRowid: number | bigint } = database
    .prepare("INSERT INTO product_lines (product_id, name, category, reason, proposed_on, proposed_by) VALUES (?, ?, ?, ?, ?, ?)")
    .run(productId, proposal.name, proposal.category, proposal.reason, on, by);
  return String(result.lastInsertRowid);
}

export function insertLineDecision(database: DatabaseSync, lineId: string, accepted: boolean, note: string | null, on: IsoDate, by: string): void {
  database
    .prepare("INSERT INTO product_line_decisions (line_id, accepted, note, decided_on, decided_by) VALUES (?, ?, ?, ?, ?)")
    .run(Number(lineId), accepted ? 1 : 0, note, on, by);
}

// Every line with its newest decision, oldest proposal first.
export function readLines(database: DatabaseSync): PnlLine[] {
  const rows: unknown[] = database
    .prepare(
      `SELECT l.id, l.product_id, l.name, l.category, l.reason, l.proposed_on, l.proposed_by,
              d.accepted, d.note, d.decided_on, d.decided_by
         FROM product_lines l
         LEFT JOIN product_line_decisions d
           ON d.id = (SELECT MAX(id) FROM product_line_decisions WHERE line_id = l.id)
        ORDER BY l.id`,
    )
    .all();
  const lines: PnlLine[] = [];
  for (const row of rows) {
    lines.push(lineOf(lineRowSchema.parse(row)));
  }
  return lines;
}

function lineOf(row: LineRow): PnlLine {
  let status: PnlLine["status"] = "proposed";
  if (row.accepted === 1) {
    status = "accepted";
  } else if (row.accepted === 0) {
    status = "declined";
  }
  return {
    id: String(row.id),
    productId: row.product_id,
    name: row.name,
    category: row.category,
    reason: row.reason,
    proposedOn: row.proposed_on,
    proposedBy: row.proposed_by,
    status: status,
    decidedOn: row.decided_on,
    decidedBy: row.decided_by,
    note: row.note,
  };
}
