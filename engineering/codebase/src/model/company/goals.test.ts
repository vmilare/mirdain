import { describe, expect, it } from "vitest";
import { decimalFromInteger, decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { FinancialMonth } from "./financials.ts";
import { caseMonthForGoal, checkGoal, featureEffect, metricAt, productEffect } from "./goals.ts";
import type { GoalCheck, GoalEffect, GoalFact, MetricReading } from "./goals.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

// A month with revenue, EBITDA and cash, and two products: "account"
// loses money, "credit" makes it.
function month(name: string, projected: boolean, revenue: number, ebitda: number, cash: number): FinancialMonth {
  return {
    month: name,
    projected: projected,
    company: { netRevenue: decimalFromInteger(revenue), ebitda: decimalFromInteger(ebitda), netIncome: decimalFromInteger(ebitda), cashAtMonthEnd: decimalFromInteger(cash) },
    products: [
      { productId: "account", lines: { netRevenue: decimalFromInteger(revenue - 10), contribution: decimalFromInteger(ebitda - 5) }, details: [] },
      { productId: "credit", lines: { netRevenue: decimalFromInteger(10), contribution: decimalFromInteger(5) }, details: [] },
    ],
    features: [],
    cells: {},
  };
}

function monthName(index: number): string {
  return `${2025 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

// 24 actual months (2025-2026): revenue 100 then 120 a month, EBITDA −10 a
// month, cash falling 10 a month from 1,000.
function actuals(): FinancialMonth[] {
  const months: FinancialMonth[] = [];
  for (let index: number = 0; index < 24; index++) {
    months.push(month(monthName(index), false, index < 12 ? 100 : 120, -10, 1000 - 10 * (index + 1)));
  }
  return months;
}

// 12 projected months (2027): EBITDA turns +10, cash rises again after
// three more months of falling.
function projected(extraEbitda: number = 0, extraCashFall: number = 0): FinancialMonth[] {
  const months: FinancialMonth[] = [];
  let cash: number = 760;
  for (let index: number = 0; index < 12; index++) {
    cash = index < 3 ? cash - 10 - extraCashFall : cash + 10;
    months.push(month(monthName(24 + index), true, 150, 10 + extraEbitda, cash));
  }
  return months;
}

function goal(metric: GoalFact["metric"], comparator: GoalFact["comparator"], value: string, byMonth: string | null): GoalFact {
  return { metric: metric, comparator: comparator, value: d(value), byMonth: byMonth };
}

describe("metricAt", (): void => {
  it("adds flows over the twelve months to a month, and needs twelve of them", (): void => {
    expect(metricAt(actuals(), 10, "netRevenue")).toBeNull();
    expect(metricAt(actuals(), 23, "netRevenue")?.value?.toString()).toBe("1440");
    expect(metricAt(actuals(), 23, "revenueGrowth")?.value?.toString()).toBe("0.2");
    expect(metricAt(actuals(), 23, "ebitdaMargin")?.value?.toFixed(4)).toBe("-0.0833");
  });

  it("reads runway as cash over the last three months' burn, with no end when cash isn't falling", (): void => {
    // Cash 760 at month 24, falling 10 a month: 76 months.
    expect(metricAt(actuals(), 23, "runwayMonths")?.value?.toString()).toBe("76");
    const all: FinancialMonth[] = actuals().concat(projected());
    const rising: MetricReading | null = metricAt(all, 35, "runwayMonths");
    expect(rising?.value).toBeNull();
  });
});

describe("checkGoal", (): void => {
  it("reads a target at its month: met, missed, or beyond the projection", (): void => {
    const met: GoalCheck = checkGoal(goal("ebitda", "atLeast", "0", "2027-12"), actuals(), projected());
    expect(met.status).toBe("met");
    expect(met.reading?.value?.toString()).toBe("120");
    expect(checkGoal(goal("ebitda", "atLeast", "0", "2026-12"), actuals(), projected()).status).toBe("missed");
    expect(checkGoal(goal("ebitda", "atLeast", "0", "2029-12"), actuals(), projected()).status).toBe("beyond");
    expect(checkGoal(goal("ebitda", "atLeast", "0", "2020-01"), actuals(), projected()).status).toBe("unknown");
  });

  it("checks a limit in every projected month, naming the worst or the first that breaks", (): void => {
    const holds: GoalCheck = checkGoal(goal("cash", "atLeast", "700", null), actuals(), projected());
    expect(holds.status).toBe("holds");
    expect(holds.reading?.month).toBe("2027-03");
    expect(holds.reading?.value?.toString()).toBe("730");
    const breaks: GoalCheck = checkGoal(goal("cash", "atLeast", "750", null), actuals(), projected());
    expect(breaks.status).toBe("breaks");
    expect(breaks.reading?.month).toBe("2027-02");
  });
});

describe("featureEffect", (): void => {
  it("is pro when the feature moves the measure toward the goal, against when away", (): void => {
    const more: GoalEffect = featureEffect(goal("ebitda", "atLeast", "0", "2027-12"), actuals(), projected(), projected(5));
    expect(more.alignment).toBe("pro");
    expect(more.with?.value?.toString()).toBe("180");
    // Spending first lowers the cash floor: against a cash limit.
    expect(featureEffect(goal("cash", "atLeast", "500", null), actuals(), projected(), projected(0, 5)).alignment).toBe("against");
    expect(featureEffect(goal("cash", "atLeast", "500", null), actuals(), projected(), projected()).alignment).toBe("neutral");
  });

  it("turns around for a ceiling", (): void => {
    expect(featureEffect(goal("ebitda", "atMost", "1000", "2027-12"), actuals(), projected(), projected(5)).alignment).toBe("against");
  });
});

describe("productEffect", (): void => {
  it("is pro when the product's own part adds to the goal, against when it takes from it", (): void => {
    const target: GoalFact = goal("ebitda", "atLeast", "0", "2026-12");
    expect(productEffect(target, actuals(), projected(), "credit").alignment).toBe("pro");
    expect(productEffect(target, actuals(), projected(), "account").alignment).toBe("against");
  });

  it("compares the product's own ratio with the goal's for growth and margin", (): void => {
    // The account grows from 90 to 110 a month (22%); credit stays flat.
    const growth: GoalFact = goal("revenueGrowth", "atLeast", "0.2", "2026-12");
    expect(productEffect(growth, actuals(), projected(), "account").alignment).toBe("pro");
    expect(productEffect(growth, actuals(), projected(), "credit").alignment).toBe("against");
  });
});

describe("caseMonthForGoal", (): void => {
  const breakEven: GoalFact = { metric: "ebitda", comparator: "atLeast", value: d("0"), byMonth: "2027-12" };

  it("counts the goal's month from the first projected month", (): void => {
    expect(caseMonthForGoal(breakEven, "2026-10", 36)).toBe(14);
    expect(caseMonthForGoal(breakEven, "2027-11", 36)).toBe(1);
  });

  it("stops at the case's last month", (): void => {
    expect(caseMonthForGoal(breakEven, "2024-01", 36)).toBe(36);
  });

  it("has no month for a limit, or for a goal already past", (): void => {
    expect(caseMonthForGoal({ ...breakEven, byMonth: null }, "2026-10", 36)).toBeNull();
    expect(caseMonthForGoal(breakEven, "2027-12", 36)).toBeNull();
  });
});
