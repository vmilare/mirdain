import { describe, expect, it } from "vitest";
import { decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { checkStatements, profileFrom, replayRevenue, runwayFrom } from "./statements.ts";
import type { ProfileValues, ReplayMonth, Runway, StatementIssue, StatementLine, StatementRow } from "./statements.ts";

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
      out.push({ month: month, productId: "account", line: line, value: d(value), cell: `S!${column}${line}` });
    }
    out.push({ month: month, productId: null, line: "incomeTax", value: d("12"), cell: `S!${column}tax` });
    out.push({ month: month, productId: null, line: "cashAtMonthEnd", value: d(String(1000 - column * 50)), cell: `S!${column}cash` });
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

describe("runwayFrom", (): void => {
  it("is cash ÷ the average monthly fall", (): void => {
    const runway: Runway = runwayFrom(rows().concat([{ month: "2026-04", productId: null, line: "cashAtMonthEnd", value: d("800"), cell: "S!4cash" }]));
    // From 950 (Jan) to 800 (Apr): 50 a month; 800 ÷ 50 = 16 months.
    expect(runway.burnPerMonth?.toString()).toBe("50");
    expect(runway.months?.toString()).toBe("16");
    // Projected forward at 50 a month: 750 in May … 0 in 16 months; the
    // last month with cash is 15 months on (July 2027).
    expect(runway.projection[0]).toEqual({ month: "2026-05", cash: d("750") });
    expect(runway.projection).toHaveLength(16);
    expect(runway.lastMonthWithCash).toBe("2027-07");
  });

  it("has no runway when cash doesn't fall", (): void => {
    const rising: StatementRow[] = [1, 2, 3, 4].map((month: number): StatementRow => ({ month: `2026-0${month}`, productId: null, line: "cashAtMonthEnd", value: d(String(100 * month)), cell: "c" }));
    expect(runwayFrom(rising).months).toBeNull();
  });
});
