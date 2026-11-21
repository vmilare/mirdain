import { decimalFromInteger, ONE } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { valueStandardTree } from "./engine/retention-adapter.ts";
import type { StandardTreeValue } from "./engine/retention-adapter.ts";
import type { RetentionCaseInputs } from "./retention-case.ts";

// What a case is worth (PRD 05, R9; decision log 2026-11-20): DCF and
// EV/Sales side by side, from the company's two settings. Finance thinks of
// a discount rate per year; the engine discounts month by month, so the
// annual rate becomes the monthly one that compounds to it.

export interface ValuationSettings {
  // e.g. 0.2 for 20% a year.
  annualDiscountRate: Decimal;
  // e.g. 4 for 4× net revenue.
  evSalesMultiple: Decimal;
}

// (1 + annual)^(1/12) − 1: twelve months at this rate give the annual one.
// Dividing the annual rate by 12 would overstate it, because monthly rates
// compound.
export function monthlyRateFromAnnual(annual: Decimal): Decimal {
  return ONE.plus(annual).pow(ONE.dividedBy(decimalFromInteger(12))).minus(ONE);
}

export function valueCase(inputs: RetentionCaseInputs, settings: ValuationSettings): StandardTreeValue {
  return valueStandardTree(inputs, monthlyRateFromAnnual(settings.annualDiscountRate), settings.evSalesMultiple);
}
