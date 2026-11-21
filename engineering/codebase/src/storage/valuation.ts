import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { CompanyValuation } from "../domain/valuation.ts";
import type { Decimal } from "../model/decimal.ts";
import { decimalTextSchema, isoDateSchema } from "../io/schemas.ts";

// The company's valuation settings (PRD 05, R9), with their history.

interface ValuationRow {
  annual_discount_rate: Decimal;
  ev_sales_multiple: Decimal;
  source: string;
  set_on: string;
  set_by: string;
}

const valuationRowSchema: z.ZodType<ValuationRow, unknown> = z.object({
  annual_discount_rate: decimalTextSchema,
  ev_sales_multiple: decimalTextSchema,
  source: z.string(),
  set_on: isoDateSchema,
  set_by: z.string(),
});

export function appendCompanyValuation(database: DatabaseSync, valuation: CompanyValuation): void {
  database
    .prepare(
      `INSERT INTO company_valuation (annual_discount_rate, ev_sales_multiple, source, set_on, set_by)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(valuation.annualDiscountRate.toString(), valuation.evSalesMultiple.toString(), valuation.source, valuation.setOn, valuation.setBy);
}

// Every version, oldest first; the last is current.
export function readCompanyValuations(database: DatabaseSync): CompanyValuation[] {
  const rows: unknown[] = database
    .prepare("SELECT annual_discount_rate, ev_sales_multiple, source, set_on, set_by FROM company_valuation ORDER BY id")
    .all();
  const valuations: CompanyValuation[] = [];
  for (const row of rows) {
    const parsed: ValuationRow = valuationRowSchema.parse(row);
    valuations.push({
      annualDiscountRate: parsed.annual_discount_rate,
      evSalesMultiple: parsed.ev_sales_multiple,
      source: parsed.source,
      setOn: parsed.set_on,
      setBy: parsed.set_by,
    });
  }
  return valuations;
}
