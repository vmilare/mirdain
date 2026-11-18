import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoMonth, MetricInput, MetricKey } from "../domain/portfolio.ts";
import { decimalTextSchema, isoDateSchema, isoMonthSchema, metricKeySchema } from "../io/schemas.ts";
import type { Decimal } from "../model/decimal.ts";

// A product's monthly figures. Like assumptions, they are only ever added:
// a corrected figure is a new row, the newest row is the current value, and
// older rows are its history (core principle 2).

interface MetricInputRow {
  product_id: string;
  month: IsoMonth;
  key: MetricKey;
  value: Decimal;
  source: string;
  entered_on: string;
  entered_by: string;
}

const metricInputRowSchema: z.ZodType<MetricInputRow> = z.object({
  product_id: z.string(),
  month: isoMonthSchema,
  key: metricKeySchema,
  value: decimalTextSchema,
  source: z.string(),
  entered_on: isoDateSchema,
  entered_by: z.string(),
});

function toMetricInput(row: MetricInputRow): MetricInput {
  return {
    productId: row.product_id,
    month: row.month,
    key: row.key,
    value: row.value,
    source: row.source,
    enteredOn: row.entered_on,
    enteredBy: row.entered_by,
  };
}

export function appendMetricInput(database: DatabaseSync, input: MetricInput): void {
  database
    .prepare(
      `INSERT INTO product_metric_inputs (product_id, month, key, value, source, entered_on, entered_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.productId,
      input.month,
      input.key,
      // Text, never a float (core principle 5).
      input.value.toString(),
      input.source,
      input.enteredOn,
      input.enteredBy,
    );
}

// The current figure for each month and key of one product, ordered by month
// and then by key. Rows are read oldest first, so a later row for the same
// month and key replaces the earlier one in the map.
export function readCurrentMetricInputs(database: DatabaseSync, productId: string): MetricInput[] {
  const rows: unknown[] = database
    .prepare("SELECT * FROM product_metric_inputs WHERE product_id = ? ORDER BY id")
    .all(productId);
  const current: Map<string, MetricInput> = new Map<string, MetricInput>();
  for (const row of rows) {
    const input: MetricInput = toMetricInput(metricInputRowSchema.parse(row));
    current.set(`${input.month} ${input.key}`, input);
  }
  const inputs: MetricInput[] = Array.from(current.values());
  inputs.sort(byMonthThenKey);
  return inputs;
}

function byMonthThenKey(a: MetricInput, b: MetricInput): number {
  if (a.month !== b.month) {
    return a.month < b.month ? -1 : 1;
  }
  if (a.key === b.key) {
    return 0;
  }
  return a.key < b.key ? -1 : 1;
}
