import { describe, expect, it } from "vitest";
import { decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { aggregatePeriod, buildMonth, burnAnalysis, highlightsOf, monthsFromStatements, periodsOf, quarterOf } from "./financials.ts";
import type { BurnAnalysis, FinancialMonth, FinancialPeriod, Highlights, MonthInputs, Period } from "./financials.ts";
import type { StatementRow } from "./statements.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

// One product, round numbers checkable by hand. Cash falls by `burn` a
// month; the cash flow explains the fall.
function inputs(month: string, cash: string, overrides: Partial<MonthInputs> = {}): MonthInputs {
  return {
    month: month,
    projected: false,
    products: [{ productId: "account", lines: { grossRevenue: d("100"), revenueTaxes: d("10"), costToServe: d("20"), acquisitionCost: d("10"), fixedCosts: d("30") }, details: [] }],
    company: {
      depreciation: d("5"),
      incomeTax: d("6"),
      cashAtMonthEnd: d(cash),
      customerFunds: d("40"),
      receivables: d("30"),
      fixedAssets: d("20"),
      customerBalances: d("40"),
      payables: d("10"),
      shareCapital: d("100"),
      retainedEarnings: d(String(Number(cash) - 100)),
      workingCapitalChange: d("-30"),
      capex: d("4"),
    },
    features: [],
    cells: { cashAtMonthEnd: [`BS!${month}`] },
    ...overrides,
  };
}

describe("buildMonth", (): void => {
  it("adds the income statement's subtotals down to net income", (): void => {
    const month: FinancialMonth = buildMonth(inputs("2026-01", "50"));
    // Net revenue 100 − 10 = 90; gross profit 90 − 20 = 70; EBITDA 70 − 10 − 30 = 30;
    // operating profit 30 − 5 = 25; net income 25 − 6 = 19.
    expect(month.company.netRevenue?.toString()).toBe("90");
    expect(month.company.grossProfit?.toString()).toBe("70");
    expect(month.company.ebitda?.toString()).toBe("30");
    expect(month.company.operatingProfit?.toString()).toBe("25");
    expect(month.company.netIncome?.toString()).toBe("19");
    expect(month.products[0]?.lines.contribution?.toString()).toBe("30");
  });

  it("totals the balance sheet", (): void => {
    const month: FinancialMonth = buildMonth(inputs("2026-01", "50"));
    // Assets 50 + 40 + 30 + 20 = 140; liabilities 40 + 10 = 50; equity 100 − 50 = 50.
    expect(month.company.totalAssets?.toString()).toBe("140");
    expect(month.company.totalLiabilities?.toString()).toBe("50");
    expect(month.company.totalEquity?.toString()).toBe("50");
    expect(month.company.liabilitiesAndEquity?.toString()).toBe("100");
  });

  it("builds the cash flow from net income", (): void => {
    const month: FinancialMonth = buildMonth(inputs("2026-01", "50"));
    // Operating 19 + 5 − 30 = −6; investing −4; net change −10.
    expect(month.company.operatingCashFlow?.toString()).toBe("-6");
    expect(month.company.investingCashFlow?.toString()).toBe("-4");
    expect(month.company.netCashChange?.toString()).toBe("-10");
  });

  it("counts a feature's money, already inside its product's lines, as \"of which from features\"", (): void => {
    // The pro forma has put the feature's 10 of gross revenue (8 net) and
    // 3 of costs into the product's lines: 110, 12, 20, 10, 33.
    const withFeature: MonthInputs = inputs("2026-01", "50", {
      products: [{ productId: "account", lines: { grossRevenue: d("110"), revenueTaxes: d("12"), costToServe: d("20"), acquisitionCost: d("10"), fixedCosts: d("33") }, details: [] }],
      features: [
        {
          featureId: "pix",
          productId: "account",
          netRevenue: d("8"),
          grossRevenue: d("10"),
          revenueTaxes: d("2"),
          costs: d("3"),
          revenueLine: { category: "grossRevenue", lineId: null },
          costLine: { category: "fixedCosts", lineId: null },
        },
      ],
    });
    const month: FinancialMonth = buildMonth(withFeature);
    expect(month.company.netRevenue?.toString()).toBe("98");
    expect(month.company.productNetRevenue?.toString()).toBe("90");
    expect(month.company.featureNetRevenue?.toString()).toBe("8");
    expect(month.company.featureCosts?.toString()).toBe("3");
    expect(month.company.ebitda?.toString()).toBe("35");
  });

  it("leaves the balance sheet out when a line is missing", (): void => {
    const partial: MonthInputs = inputs("2026-01", "50");
    delete partial.company.payables;
    const month: FinancialMonth = buildMonth(partial);
    expect(month.company.totalAssets).toBeUndefined();
    expect(month.company.cashAtMonthEnd?.toString()).toBe("50");
  });
});

describe("periodsOf", (): void => {
  const months: string[] = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04"];

  it("groups calendar quarters, the first one partial", (): void => {
    const quarters: Period[] = periodsOf(months, "quarter");
    expect(quarters.map((period: Period): number => period.months.length)).toEqual([2, 3, 1]);
    expect(quarterOf("2026-05")).toBe("2026-Q2");
  });

  it("counts LTM blocks back from the latest month, whole blocks only", (): void => {
    const many: string[] = [];
    for (let index: number = 0; index < 30; index++) {
      many.push(`20${24 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`);
    }
    const blocks: Period[] = periodsOf(many, "ltm");
    expect(blocks).toHaveLength(2);
    expect(blocks[1]?.months[11]).toBe("2026-06");
    expect(blocks[0]?.months[0]).toBe("2024-07");
  });

  it("gives one partial block with less than a year", (): void => {
    expect(periodsOf(months, "ltm")[0]?.months).toHaveLength(6);
  });
});

describe("aggregatePeriod", (): void => {
  it("adds flows and keeps the last month's positions", (): void => {
    const months: FinancialMonth[] = [buildMonth(inputs("2026-01", "50")), buildMonth(inputs("2026-02", "40"))];
    const period: FinancialPeriod = aggregatePeriod(months, { kind: "quarter", months: ["2026-01", "2026-02"], fullLength: 3 });
    expect(period.company.netIncome?.toString()).toBe("38");
    expect(period.company.cashAtMonthEnd?.toString()).toBe("40");
    expect(period.products[0]?.lines.grossRevenue?.toString()).toBe("200");
    expect(period.cells.cashAtMonthEnd).toEqual(["BS!2026-01", "BS!2026-02"]);
  });
});

describe("burnAnalysis", (): void => {
  it("averages the net burn from the cash flow over the last 3 months and gives the runway", (): void => {
    const months: FinancialMonth[] = [buildMonth(inputs("2026-01", "100")), buildMonth(inputs("2026-02", "90")), buildMonth(inputs("2026-03", "80")), buildMonth(inputs("2026-04", "70"))];
    const burn: BurnAnalysis = burnAnalysis(months);
    // Net burn −(−6 − 4) = 10 a month; runway 70 ÷ 10 = 7 months.
    expect(burn.method).toBe("cash-flow");
    expect(burn.netBurnPerMonth?.toString()).toBe("10");
    expect(burn.runwayMonths?.toString()).toBe("7");
    expect(burn.burnFrom).toBe("2026-02");
    expect(burn.lastMonthWithCash).toBe("2026-10");
    // Gross burn: 10 + 20 + 10 + 30 + 6 + 4 = 80.
    expect(burn.grossBurnPerMonth?.toString()).toBe("80");
  });

  it("uses the fall in cash when there's no cash flow statement", (): void => {
    const months: FinancialMonth[] = [];
    for (const [month, cash] of [["2026-01", "100"], ["2026-02", "94"], ["2026-03", "88"], ["2026-04", "82"]]) {
      const plain: MonthInputs = inputs(month ?? "", cash ?? "");
      delete plain.company.workingCapitalChange;
      delete plain.company.capex;
      months.push(buildMonth(plain));
    }
    const burn: BurnAnalysis = burnAnalysis(months);
    expect(burn.method).toBe("cash-change");
    expect(burn.netBurnPerMonth?.toString()).toBe("6");
  });

  it("has no runway limit when cash grows", (): void => {
    const months: FinancialMonth[] = [buildMonth(inputs("2026-01", "70")), buildMonth(inputs("2026-02", "80")), buildMonth(inputs("2026-03", "90"))];
    for (const month of months) {
      month.company.operatingCashFlow = d("14");
    }
    expect(burnAnalysis(months).runwayMonths).toBeNull();
  });
});

describe("highlightsOf", (): void => {
  it("compares the latest LTM with the one before, and gives the product mix", (): void => {
    const months: FinancialMonth[] = [];
    for (let index: number = 0; index < 24; index++) {
      const month: string = `20${25 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
      const gross: string = index < 12 ? "100" : "110";
      const monthInputs: MonthInputs = inputs(month, String(500 - index * 10));
      const product: MonthInputs["products"][number] | undefined = monthInputs.products[0];
      if (product !== undefined) {
        product.lines.grossRevenue = d(gross);
      }
      months.push(buildMonth(monthInputs));
    }
    const highlights: Highlights = highlightsOf(months);
    expect(highlights.columns).toHaveLength(2);
    // Net revenue 12 × 90 = 1080, then 12 × 100 = 1200: +11.1%.
    expect(highlights.columns[1]?.values.netRevenue?.toString()).toBe("1200");
    expect(highlights.columns[1]?.values.revenueGrowth?.toFixed(4)).toBe("0.1111");
    expect(highlights.columns[0]?.values.revenueGrowth).toBeUndefined();
    expect(highlights.quarters).toHaveLength(8);
    expect(highlights.mix[0]?.share.toString()).toBe("1");
  });
});

describe("monthsFromStatements", (): void => {
  it("reads the uploaded rows into months, keeping each figure's cell", (): void => {
    const rows: StatementRow[] = [
      { month: "2026-01", productId: "account", line: "grossRevenue", value: d("100"), cell: "IS!C2", lineId: null },
      { month: "2026-01", productId: null, line: "cashAtMonthEnd", value: d("50"), cell: "BS!C2", lineId: null },
    ];
    const months: FinancialMonth[] = monthsFromStatements(rows, ["account"]);
    expect(months[0]?.company.netRevenue?.toString()).toBe("100");
    expect(months[0]?.cells["account|grossRevenue"]).toEqual(["IS!C2"]);
    expect(months[0]?.cells.cashAtMonthEnd).toEqual(["BS!C2"]);
  });
});
