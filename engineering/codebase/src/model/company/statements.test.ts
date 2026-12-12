import { describe, expect, it } from "vitest";
import { decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { checkStatements, profileFrom, replayRevenue } from "./statements.ts";
import type { ProfileValues, ReplayMonth, StatementIssue, StatementLine, StatementRow } from "./statements.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

// One product over three months, round numbers checkable by hand.
function rows(taxInMarch: string = "10"): StatementRow[] {
  const out: StatementRow[] = [];
  const months: string[] = ["2026-01", "2026-02", "2026-03"];
  let column: number = 0;
  for (const month of months) {
    column += 1;
    const lines: [StatementLine, string][] = [
      ["grossRevenue", "100"],
      ["revenueTaxes", month === "2026-03" ? taxInMarch : "10"],
      ["costToServe", "20"],
      ["acquisitionCost", "10"],
      ["fixedCosts", "30"],
    ];
    for (const [line, value] of lines) {
      out.push({ month: month, productId: "account", line: line, value: d(value), cell: `S!${column}${line}`, lineId: null });
    }
    out.push({ month: month, productId: null, line: "incomeTax", value: d("12"), cell: `S!${column}tax`, lineId: null });
    out.push({ month: month, productId: null, line: "cashAtMonthEnd", value: d(String(1000 - column * 50)), cell: `S!${column}cash`, lineId: null });
  }
  return out;
}

describe("profileFrom", (): void => {
  it("derives the tax-on-revenue rate, monthly fixed costs and tax-on-profit rate, with their cells", (): void => {
    const profile: ProfileValues = profileFrom(rows(), ["account"]);
    expect(profile.products[0]?.revenueTaxRate?.value.toString()).toBe("0.1");
    expect(profile.products[0]?.fixedCostsPerMonth?.value.toString()).toBe("30");
    // Profit before tax: 100 − 10 − 20 − 10 − 30 = 30 a month; tax 12 → 40%.
    expect(profile.incomeTaxRate?.value.toString()).toBe("0.4");
    expect(profile.products[0]?.fixedCostsPerMonth?.cells).toHaveLength(3);
  });

  it("averages fixed costs over months, not rows, when the product has its own fixed-cost line", (): void => {
    // Each month adds an own line of 15 beside the standard 30: two rows a
    // month, but the product's fixed costs are 45 a month, not 22.5.
    const withOwnLine: StatementRow[] = rows();
    for (const month of ["2026-01", "2026-02", "2026-03"]) {
      withOwnLine.push({ month: month, productId: "account", line: "fixedCosts", value: d("15"), cell: `S!${month}own`, lineId: "account-team" });
    }
    const profile: ProfileValues = profileFrom(withOwnLine, ["account"]);
    expect(profile.products[0]?.fixedCostsPerMonth?.value.toString()).toBe("45");
    expect(profile.products[0]?.fixedCostsPerMonth?.months).toBe(3);
  });
});

describe("checkStatements", (): void => {
  it("flags a month whose tax-on-revenue rate strays from the typical one", (): void => {
    const issues: StatementIssue[] = checkStatements(rows("20"), ["account"]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ kind: "tax-rate-outlier", month: "2026-03" });
  });

  it("flags a missing line", (): void => {
    const partial: StatementRow[] = rows().filter((row: StatementRow): boolean => !(row.month === "2026-02" && row.line === "fixedCosts"));
    expect(checkStatements(partial, ["account"])).toContainEqual({ kind: "missing", month: "2026-02", productId: "account", line: "fixedCosts" });
  });

  it("finds nothing wrong in a clean file", (): void => {
    expect(checkStatements(rows(), ["account"])).toEqual([]);
  });
});

describe("replayRevenue", (): void => {
  it("compares the revenue replayed from the figures with the statements, month by month", (): void => {
    const replayed: Map<string, Decimal> = new Map([
      ["2026-01", d("99")],
      ["2026-02", d("90")],
    ]);
    const months: ReplayMonth[] = replayRevenue(replayed, rows(), "account");
    expect(months.map((month: ReplayMonth): boolean => month.matches)).toEqual([true, false]);
    expect(months[1]?.difference.toString()).toBe("10");
  });
});

