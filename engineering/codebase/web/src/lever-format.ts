import { LEVERS } from "../../src/domain/levers.ts";
import type { LeverId, LeverUnit } from "../../src/domain/levers.ts";
import { formatCount, formatMoney, formatPercent } from "./format.ts";
import type { Language } from "./i18n.ts";

// A lever's value as people read it: customers as a count, money in BRL,
// rates as percentages. A monthly change in a rate is shown in points
// ("−0.03 pp a month"). Rounded only here, when shown.
export function formatLever(text: string, lever: LeverId, language: Language): string {
  return formatByUnit(text, LEVERS[lever].unit, language);
}

export function formatByUnit(text: string, unit: LeverUnit, language: Language): string {
  switch (unit) {
    case "customers":
      return formatCount(text, language, 0);
    case "brl":
      return formatMoney(text, language, 2);
    case "fraction":
      return formatPercent(text, language);
    case "fraction-per-month":
      return `${formatPercent(text, language)}/mo`;
  }
}
