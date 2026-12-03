import { LEVERS } from "../../src/domain/levers.ts";
import type { LeverId, LeverUnit } from "../../src/domain/levers.ts";
import { formatCount, formatMoney, formatMoneyCompact, formatPercent } from "./format.ts";
import type { Language } from "./i18n.ts";

// A lever's value as people read it: customers as a count, money in BRL,
// rates as percentages. A monthly change in a rate is shown in points
// ("−0.03 pp a month"). Rounded only here, when shown. Large amounts of
// money, like a product's monthly fixed costs, read short: R$28M, not
// R$28,000,000.00.
export function formatLever(text: string, lever: LeverId, language: Language): string {
  return formatByUnit(text, LEVERS[lever].unit, language);
}

export function formatByUnit(text: string, unit: LeverUnit, language: Language): string {
  switch (unit) {
    case "customers":
      return formatCount(text, language, 0);
    case "brl":
      return Math.abs(Number(text)) >= 1000000 ? formatMoneyCompact(text, language) : formatMoney(text, language, 2);
    case "fraction":
      return formatPercent(text, language);
    case "fraction-per-month":
      return `${formatPercent(text, language)}/mo`;
  }
}
