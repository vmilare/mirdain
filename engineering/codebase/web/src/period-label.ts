import type { Period } from "../../src/model/company/financials.ts";
import { formatMonth, localeFor } from "./format.ts";
import type { Language } from "./i18n.ts";
import type { Text } from "./react-helpers.ts";

// A period's column heading: "Oct 2026", "Q3 2026", "LTM Oct 2026" (the
// twelve months to October; "12 m to Oct 2027" when projected), "2025", or
// "2026 (10 m)" when the file starts or ends mid-year.

export function periodLabel(period: Period, projected: boolean, t: Text["t"], language: Language): string {
  const first: string = period.months[0] ?? "";
  const last: string = period.months[period.months.length - 1] ?? "";
  const partial: boolean = period.months.length < period.fullLength;
  if (period.kind === "month") {
    return shortMonth(last, language);
  }
  if (period.kind === "ltm") {
    return t(projected ? "financials.periodName.ntm" : "financials.periodName.ltm", { month: shortMonth(last, language) });
  }
  const name: string = period.kind === "year" ? first.slice(0, 4) : `Q${Math.floor((Number(first.slice(5, 7)) - 1) / 3) + 1} ${first.slice(0, 4)}`;
  if (partial) {
    return t("financials.periodName.partial", { name: name, count: period.months.length });
  }
  return name;
}

// "2026-10" → "Oct 2026" ("out. de 2026" in Portuguese).
export function shortMonth(month: string, language: Language): string {
  const date: Date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return formatMonth(month, language);
  }
  return new Intl.DateTimeFormat(localeFor(language), { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

// Where a figure came from, for its tooltip: "Balance sheet!Z9", or the
// first cell and how many more.
export function cellsTitle(cells: string[] | undefined, t: Text["t"]): string {
  if (cells === undefined || cells.length === 0) {
    return t("financials.computed");
  }
  const first: string = cells[0] ?? "";
  if (cells.length === 1) {
    return t("financials.cells", { first: first });
  }
  return t("financials.cellsMore", { first: first, count: cells.length - 1 });
}
