import { describe, expect, it } from "vitest";
import { formatCount, formatDate, formatMoney, formatMonth, formatPercent, formatPercentShort, formatThousands, formatValue } from "./format.ts";

// Intl puts a non-breaking space (U+00A0) after "R$" in pt-BR; normalize it
// so the expected strings are readable.
function plain(text: string): string {
  return text.replace(/ /g, " ");
}

describe("formatMoney", (): void => {
  it("follows each language's separators", (): void => {
    expect(formatMoney("1234567.891", "en", 2)).toBe("R$1,234,567.89");
    expect(plain(formatMoney("1234567.891", "pt-BR", 2))).toBe("R$ 1.234.567,89");
  });

  it("rounds half to even, only for display", (): void => {
    expect(formatMoney("0.125", "en", 2)).toBe("R$0.12");
    expect(formatMoney("0.135", "en", 2)).toBe("R$0.14");
  });

  it("puts negatives in parentheses, in both languages", (): void => {
    expect(formatMoney("-1234.5", "en", 2)).toBe("(R$1,234.50)");
    expect(plain(formatMoney("-1234.5", "pt-BR", 2))).toBe("(R$ 1.234,50)");
    expect(formatCount("-1500", "en", 0)).toBe("(1,500)");
  });

  it("shows a negative that rounds to zero as a plain zero", (): void => {
    expect(formatMoney("-0.001", "en", 2)).toBe("R$0.00");
  });

  it("formats a 28-digit value without float errors", (): void => {
    expect(formatMoney("18625318.27793997292195973380", "en", 2)).toBe("R$18,625,318.28");
  });
});

describe("formatPercent and formatValue", (): void => {
  it("shows fractions as percentages", (): void => {
    expect(formatPercent("0.985", "en")).toBe("98.5%");
    expect(formatPercent("0.0005", "en")).toBe("0.05%");
    expect(plain(formatPercent("0.1125", "pt-BR"))).toBe("11,25%");
  });

  it("picks the format from the unit", (): void => {
    expect(formatValue("0.007", "fraction", "en")).toBe("0.7%");
    expect(formatValue("4000000", "count", "en")).toBe("4,000,000");
    expect(formatValue("0.12", "brl", "en")).toBe("R$0.12");
  });

  it("leaves text that isn't a number unchanged", (): void => {
    expect(formatCount("n/a", "en", 0)).toBe("n/a");
  });
});

describe("formatDate", (): void => {
  it("formats an ISO date per language, without shifting the day", (): void => {
    expect(formatDate("2026-10-29", "en")).toBe("Oct 29, 2026");
    expect(formatDate("2026-10-29", "pt-BR")).toBe("29 de out. de 2026");
  });
});

describe("formatMonth", (): void => {
  it("writes the month in the user's language", (): void => {
    expect(formatMonth("2026-10", "en")).toBe("October 2026");
    expect(formatMonth("2026-10", "pt-BR")).toBe("outubro de 2026");
  });
});

describe("formatThousands", (): void => {
  it("shows a statement's figure in R$ thousand, without float rounding", (): void => {
    expect(formatThousands("1234567.89", "en")).toBe("1,235");
    expect(formatThousands("1234567.89", "pt-BR")).toBe("1.235");
    expect(formatThousands("499.99", "en")).toBe("0");
  });

  it("keeps a negative figure negative", (): void => {
    expect(plain(formatThousands("-11800000", "en"))).toBe(plain(formatThousands("11800000", "en")).replace("11,800", "(11,800)"));
  });
});

describe("formatPercentShort", (): void => {
  it("shows one decimal place", (): void => {
    expect(formatPercentShort("0.29167", "en")).toBe("29.2%");
  });
});
