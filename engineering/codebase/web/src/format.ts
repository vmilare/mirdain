import type { Unit } from "../../src/domain/assumption.ts";
import type { Language } from "./i18n.ts";

// Formats numbers for the screen. Values arrive from the API as exact text
// ("1234.5678"), and Intl.NumberFormat formats that text exactly: the number
// never passes through a float. Rounding happens here, at the edge, never in
// the model (engineering/tech_specs/plan.md, section 4): half-even, like the model.

export function localeFor(language: Language): string {
  return language === "pt-BR" ? "pt-BR" : "en-US";
}

// Intl.NumberFormat accepts text only in this numeric form.
function isNumericText(text: string): text is Intl.StringNumericLiteral {
  return /^-?\d+(\.\d+)?$/.test(text);
}

// Negatives print in accounting style, "(R$1,234.50)", in both languages:
// that's how a CFO reads a P&L, and it keeps red free for the brand accent.
// Intl's own `currencySign: "accounting"` does this in English only, so we
// format the magnitude and add the parentheses ourselves.
function format(text: string, language: Language, options: Intl.NumberFormatOptions): string {
  const negative: boolean = text.startsWith("-");
  const magnitude: string = negative ? text.slice(1) : text;
  if (!isNumericText(magnitude)) {
    return text;
  }
  const formatter: Intl.NumberFormat = new Intl.NumberFormat(localeFor(language), {
    ...options,
    roundingMode: "halfEven",
  });
  const formatted: string = formatter.format(magnitude);
  // "-0.001" rounds to "R$0.00": a zero gets no parentheses.
  if (negative && /[1-9]/.test(formatted)) {
    return `(${formatted})`;
  }
  return formatted;
}

export function formatMoney(text: string, language: Language, fractionDigits: number): string {
  return format(text, language, {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

// "0.985" → "98.5%". Small rates like a 0.05% loss rate need more digits.
// Large amounts in short form: "R$2.2B", "R$107.1M" ("R$ 2,2 bi" in
// Portuguese). For rankings and charts, where the size matters more than
// the last real; the exact value stays one click away.
export function formatMoneyCompact(text: string, language: Language): string {
  return format(text, language, { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
}

// Statements in thousands of reais, the way FP&A and data terminals show
// them: "1234567.89" → "1,235". The point moves three places in the text
// itself, so the amount stays exact until Intl rounds it.
export function formatThousands(text: string, language: Language): string {
  return format(shiftPoint(text, 3), language, { maximumFractionDigits: 0 });
}

// "1234567.89", 3 → "1234.56789"; "-12.5", 3 → "-0.0125".
function shiftPoint(text: string, places: number): string {
  const negative: boolean = text.startsWith("-");
  const magnitude: string = negative ? text.slice(1) : text;
  if (!/^\d+(\.\d+)?$/.test(magnitude)) {
    return text;
  }
  const [whole, fraction] = magnitude.split(".");
  const digits: string = (whole ?? "").padStart(places + 1, "0");
  const shifted: string = `${digits.slice(0, digits.length - places)}.${digits.slice(digits.length - places)}${fraction ?? ""}`;
  return negative ? `-${shifted}` : shifted;
}

// "0.29167" → "29.2%": for ratios read at a glance (margins, growth).
export function formatPercentShort(text: string, language: Language): string {
  return format(text, language, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatPercent(text: string, language: Language): string {
  return format(text, language, { style: "percent", maximumFractionDigits: 3 });
}

export function formatCount(text: string, language: Language, fractionDigits: number): string {
  return format(text, language, { maximumFractionDigits: fractionDigits });
}

// An assumption's value, shown in its unit.
export function formatValue(text: string, unit: Unit, language: Language): string {
  if (unit === "brl") {
    return formatMoney(text, language, 2);
  }
  if (unit === "fraction") {
    return formatPercent(text, language);
  }
  return formatCount(text, language, 2);
}

// "2026-10-29" → "Oct 29, 2026" or "29 de out. de 2026". Read as UTC so the
// day never shifts with the browser's time zone.
export function formatDate(isoDate: string, language: Language): string {
  const date: Date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(localeFor(language), { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

// "2026-10" → "October 2026" or "outubro de 2026".
export function formatMonth(isoMonth: string, language: Language): string {
  const date: Date = new Date(`${isoMonth}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return isoMonth;
  }
  return new Intl.DateTimeFormat(localeFor(language), { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}
