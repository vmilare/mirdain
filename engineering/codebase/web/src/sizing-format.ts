import type { FactorUnit } from "../../src/domain/sizing.ts";
import { decimalFromString } from "../../src/model/decimal.ts";
import type { Decimal } from "../../src/model/decimal.ts";
import { formatCount, formatMoney, formatMoneyCompact, formatPercent } from "./format.ts";
import type { Language } from "./i18n.ts";

// A goal's or cost's factors, as the PM reads and types them (PRD 05,
// section R). Shares and rates are shown and typed as percentages (25 for
// 25%, 0.4 for 0.4 points of retention); money and counts as they are. The
// conversion uses decimal.js, never JavaScript numbers, so 0.4 ÷ 100 is
// exactly 0.004 (learning log 2026-12-02).

const HUNDRED: Decimal = decimalFromString("100");

export function isPercent(unit: FactorUnit): boolean {
  return unit === "share" || unit === "rate";
}

export function formatFactor(text: string, unit: FactorUnit, language: Language): string {
  switch (unit) {
    case "share":
    case "rate":
      return formatPercent(text, language);
    case "brl":
      return Math.abs(Number(text)) >= 1000000 ? formatMoneyCompact(text, language) : formatMoney(text, language, 2);
    case "count":
      return formatCount(text, language, 2);
    case "customers":
      return formatCount(text, language, 0);
  }
}

// From the model's units to what the PM types: 0.004 becomes 0.4.
export function toTyped(value: string, unit: FactorUnit): string {
  const number: Decimal = decimalFromString(value);
  return isPercent(unit) ? number.times(HUNDRED).toString() : number.toString();
}

// Back to the model's units, or null when it isn't a number. A comma
// works as the decimal mark too, as Brazilians write it.
export function fromTyped(text: string, unit: FactorUnit): string | null {
  const cleaned: string = text.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const number: Decimal = decimalFromString(cleaned);
  return isPercent(unit) ? number.dividedBy(HUNDRED).toString() : number.toString();
}
