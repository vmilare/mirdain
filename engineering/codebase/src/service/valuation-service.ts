import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { User } from "../domain/portfolio.ts";
import type { CompanyValuation } from "../domain/valuation.ts";
import { decimalFromInteger, ONE, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { appendCompanyValuation, readCompanyValuations } from "../storage/valuation.ts";
import { ValidationError } from "./errors.ts";
import { requireHeadOfProduct } from "./user-service.ts";

// The company's settings for valuing a case (PRD 05, R9; decision log
// 2026-11-20): set by the Head of Product beside the bar, with a source.

// A multiple past this is almost surely a typo (40 instead of 4.0).
const MAX_MULTIPLE: Decimal = decimalFromInteger(30);

export interface ValuationChange {
  annualDiscountRate: Decimal;
  evSalesMultiple: Decimal;
  source: string;
}

export interface ValuationHistory {
  // null until the Head of Product sets them.
  current: CompanyValuation | null;
  // Earlier versions, oldest first.
  history: CompanyValuation[];
}

export function getCompanyValuation(database: DatabaseSync): ValuationHistory {
  const all: CompanyValuation[] = readCompanyValuations(database);
  return { current: all[all.length - 1] ?? null, history: all.slice(0, -1) };
}

export function setCompanyValuation(database: DatabaseSync, change: ValuationChange, by: User, today: IsoDate): ValuationHistory {
  requireHeadOfProduct(by, "Only the Head of Product sets the company's valuation settings");
  if (change.annualDiscountRate.lessThanOrEqualTo(ZERO) || change.annualDiscountRate.greaterThanOrEqualTo(ONE)) {
    throw new ValidationError("The discount rate is a year's rate between 0 and 1 (0.2 for 20%)");
  }
  if (change.evSalesMultiple.lessThanOrEqualTo(ZERO) || change.evSalesMultiple.greaterThan(MAX_MULTIPLE)) {
    throw new ValidationError(`The EV/Sales multiple is above 0 and at most ${MAX_MULTIPLE.toString()}`);
  }
  const source: string = change.source.trim();
  if (source === "") {
    throw new ValidationError("Say where the discount rate and the multiple come from");
  }
  appendCompanyValuation(database, {
    annualDiscountRate: change.annualDiscountRate,
    evSalesMultiple: change.evSalesMultiple,
    source: source,
    setOn: today,
    setBy: by.name,
  });
  return getCompanyValuation(database);
}
