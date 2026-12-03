import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { AcceptedRange, LeverId, SetRangeOrigin } from "../domain/levers.ts";
import { decimalTextSchema, isoDateSchema, leverIdSchema } from "../io/schemas.ts";
import type { Decimal } from "../model/decimal.ts";

// Ranges the PM set for a product's levers (PRD 04, R2b): benchmarks the
// analyst found, and the PM's own estimates (founder, 2026-12-02). Only ever
// added; the newest per lever is current (core principle 2).

interface RangeRow {
  lever: LeverId;
  origin: SetRangeOrigin;
  low: Decimal;
  high: Decimal;
  source: string;
  accepted_on: string;
  accepted_by: string;
}

const rangeRowSchema: z.ZodType<RangeRow, unknown> = z.object({
  lever: leverIdSchema,
  origin: z.enum(["benchmark", "estimate"]),
  low: decimalTextSchema,
  high: decimalTextSchema,
  source: z.string(),
  accepted_on: isoDateSchema,
  accepted_by: z.string(),
});

export function appendLeverRange(database: DatabaseSync, productId: string, range: AcceptedRange): void {
  database
    .prepare("INSERT INTO lever_ranges (product_id, lever, origin, low, high, source, accepted_on, accepted_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(productId, range.lever, range.origin, range.low.toString(), range.high.toString(), range.source, range.acceptedOn, range.acceptedBy);
}

// The newest accepted range per lever.
export function readCurrentLeverRanges(database: DatabaseSync, productId: string): Map<LeverId, AcceptedRange> {
  const rows: unknown[] = database
    .prepare("SELECT lever, origin, low, high, source, accepted_on, accepted_by FROM lever_ranges WHERE product_id = ? ORDER BY id")
    .all(productId);
  const current: Map<LeverId, AcceptedRange> = new Map<LeverId, AcceptedRange>();
  for (const row of rows) {
    const parsed: RangeRow = rangeRowSchema.parse(row);
    // Later rows replace earlier ones: the newest wins.
    current.set(parsed.lever, {
      lever: parsed.lever,
      origin: parsed.origin,
      low: parsed.low,
      high: parsed.high,
      source: parsed.source,
      acceptedOn: parsed.accepted_on,
      acceptedBy: parsed.accepted_by,
    });
  }
  return current;
}
