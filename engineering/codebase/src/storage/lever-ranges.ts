import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { isLeverId } from "../domain/levers.ts";
import type { AcceptedRange, LeverId } from "../domain/levers.ts";
import { decimalTextSchema, isoDateSchema } from "../io/schemas.ts";
import type { Decimal } from "../model/decimal.ts";

// Benchmark ranges the PM accepted for a product's levers (PRD 04, R2b).
// Only ever added; the newest per lever is current (core principle 2).

export const leverIdSchema: z.ZodType<LeverId> = z.custom<LeverId>(
  (value: unknown): boolean => typeof value === "string" && isLeverId(value),
  "Unknown lever",
);

interface RangeRow {
  lever: LeverId;
  low: Decimal;
  high: Decimal;
  source: string;
  accepted_on: string;
  accepted_by: string;
}

const rangeRowSchema: z.ZodType<RangeRow, unknown> = z.object({
  lever: leverIdSchema,
  low: decimalTextSchema,
  high: decimalTextSchema,
  source: z.string(),
  accepted_on: isoDateSchema,
  accepted_by: z.string(),
});

export function appendLeverRange(database: DatabaseSync, productId: string, range: AcceptedRange): void {
  database
    .prepare("INSERT INTO lever_ranges (product_id, lever, low, high, source, accepted_on, accepted_by) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(productId, range.lever, range.low.toString(), range.high.toString(), range.source, range.acceptedOn, range.acceptedBy);
}

// The newest accepted range per lever.
export function readCurrentLeverRanges(database: DatabaseSync, productId: string): Map<LeverId, AcceptedRange> {
  const rows: unknown[] = database
    .prepare("SELECT lever, low, high, source, accepted_on, accepted_by FROM lever_ranges WHERE product_id = ? ORDER BY id")
    .all(productId);
  const current: Map<LeverId, AcceptedRange> = new Map<LeverId, AcceptedRange>();
  for (const row of rows) {
    const parsed: RangeRow = rangeRowSchema.parse(row);
    // Later rows replace earlier ones: the newest wins.
    current.set(parsed.lever, {
      lever: parsed.lever,
      low: parsed.low,
      high: parsed.high,
      source: parsed.source,
      acceptedOn: parsed.accepted_on,
      acceptedBy: parsed.accepted_by,
    });
  }
  return current;
}
