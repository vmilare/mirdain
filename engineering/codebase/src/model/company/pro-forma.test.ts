import { describe, expect, it } from "vitest";
import { decimalFromInteger, decimalFromString, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { valueCompany, sensitivityGrid } from "./company-value.ts";
import type { CompanyValue, SensitivityGrid } from "./company-value.ts";
import { aggregatePeriod, buildMonth } from "./financials.ts";
import type { FinancialMonth, MonthInputs } from "./financials.ts";
import { caseOnLines, costsBeforeTax, featureImpact, lastMonthWithCash, proFormaDrivers, projectProForma, statementsRevenueTaxRate } from "./pro-forma.ts";
import type { FeatureImpact, FeatureLayer, ProductDrivers, ProFormaDrivers } from "./pro-forma.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

const STANDARD_TAX: Decimal = d("0.34");

// 24 actual months of one product: revenue 100 a month in the first year,
// 121 in the second (so growth compounds to 1.21 a year), costs at fixed
// shares of revenue, and a balance sheet that balances. A loss-making
// company has larger fixed costs and pays no tax on profit.
function actualMonth(index: number, lossMaking: boolean = false): FinancialMonth {
  const month: string = `20${25 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  const gross: Decimal = index < 12 ? d("100") : d("121");
  const cash: Decimal = d("1000").minus(decimalFromInteger(index * 10));
  const monthInputs: MonthInputs = {
    month: month,
    projected: false,
    products: [
      {
        productId: "account",
        lines: { grossRevenue: gross, revenueTaxes: gross.times(d("0.1")), costToServe: gross.times(d("0.2")), acquisitionCost: gross.times(d("0.1")), fixedCosts: lossMaking ? d("90") : d("30") },
        // The product's own line "Interchange" is 40% of its revenue.
        details: [{ lineId: "7", category: "grossRevenue", value: gross.times(d("0.4")) }],
      },
    ],
    company: {
      depreciation: gross.times(d("0.9")).times(d("0.05")),
      incomeTax: lossMaking ? d("0") : d("3"),
      cashAtMonthEnd: cash,
      customerFunds: gross.times(d("2")),
      receivables: gross.times(d("0.5")),
      fixedAssets: d("200"),
      customerBalances: gross.times(d("2")),
      payables: d("10"),
      shareCapital: d("500"),
      // Assets − liabilities − share capital, so it balances.
      retainedEarnings: cash.plus(gross.times(d("0.5"))).plus(d("200")).minus(d("10")).minus(d("500")),
      workingCapitalChange: d("-5"),
      capex: gross.times(d("0.9")).times(d("0.08")),
    },
    features: [],
    cells: {},
  };
  return buildMonth(monthInputs);
}

function actuals(lossMaking: boolean = false): FinancialMonth[] {
  const months: FinancialMonth[] = [];
  for (let index: number = 0; index < 24; index++) {
    months.push(actualMonth(index, lossMaking));
  }
  return months;
}

function drivers(): ProFormaDrivers {
  const found: ProFormaDrivers | null = proFormaDrivers(actuals(), STANDARD_TAX);
  if (found === null) {
    throw new Error("no drivers");
  }
  return found;
}

describe("a product's own lines (founder, 2026-12-04)", (): void => {
  it("keep their share of their type in the projected months", (): void => {
    expect(drivers().products[0]?.lineShares.map((item: ProFormaDrivers["products"][number]["lineShares"][number]): string => `${item.lineId}:${item.share.value.toString()}`)).toEqual(["7:0.4"]);
    const projected: FinancialMonth[] = projectProForma(actuals(), drivers(), [], 3);
    const product: FinancialMonth["products"][number] | undefined = projected[2]?.products[0];
    const gross: Decimal = product?.lines.grossRevenue ?? ZERO;
    expect(product?.details[0]?.value.toString()).toBe(gross.times(d("0.4")).toString());
  });
});

describe("statementsRevenueTaxRate", (): void => {
  it("gives the product's tax on revenue from the statements", (): void => {
    expect(statementsRevenueTaxRate(drivers(), "account")?.toString()).toBe("0.1");
  });

  it("gives nothing for a product with no revenue in the window, so the case's own rate is used", (): void => {
    const found: ProFormaDrivers = drivers();
    const product: ProductDrivers | undefined = found.products[0];
    if (product === undefined) {
      throw new Error("no product");
    }
    // What proFormaDrivers reads for a product with no revenue: a 0% placeholder.
    const noRevenue: ProductDrivers = { ...product, productId: "new-account", hasRevenue: false, revenueTaxRate: { value: ZERO, months: 12, cells: [] } };
    found.products.push(noRevenue);
    expect(statementsRevenueTaxRate(found, "new-account")).toBeNull();
    expect(statementsRevenueTaxRate(found, "unknown")).toBeNull();
  });
});

describe("proFormaDrivers", (): void => {
  it("reads growth as the monthly rate that compounds the prior twelve months into the last twelve", (): void => {
    const growth: Decimal = drivers().products[0]?.monthlyGrowth.value ?? ZERO;
    // 1.21^(1/12) − 1 ≈ 1.6%.
    expect(growth.toFixed(5)).toBe("0.01601");
    expect(drivers().products[0]?.annualGrowth.toFixed(4)).toBe("0.2100");
    expect(drivers().growthMethod).toBe("ltm-over-prior");
  });

  it("reads each cost as its share of revenue over the last twelve months", (): void => {
    const product: ProFormaDrivers["products"][number] | undefined = drivers().products[0];
    expect(product?.revenueTaxRate.value.toString()).toBe("0.1");
    expect(product?.costToServeShare.value.toString()).toBe("0.2");
    expect(product?.fixedCostsPerMonth.value.toString()).toBe("30");
    expect(drivers().company.depreciationShare.value.toString()).toBe("0.05");
    expect(drivers().company.capexShare.value.toString()).toBe("0.08");
    expect(drivers().company.receivablesMonths?.value.toString()).toBe("0.5");
  });

  it("reads the tax rate from the statements, or takes the standard one when there was no profit to tax", (): void => {
    expect(drivers().company.incomeTaxRateSource).toBe("statements");
    const loss: ProFormaDrivers | null = proFormaDrivers(actuals(true), STANDARD_TAX);
    expect(loss?.company.incomeTaxRateSource).toBe("standard");
    expect(loss?.company.incomeTaxRate.value.toString()).toBe("0.34");
  });
});

describe("projectProForma", (): void => {
  const projected: FinancialMonth[] = projectProForma(actuals(), drivers(), [], 36);

  it("projects the months that follow the actual ones, revenue compounding", (): void => {
    expect(projected).toHaveLength(36);
    expect(projected[0]?.month).toBe("2027-01");
    expect(projected[0]?.projected).toBe(true);
    const twelfth: Decimal = projected[11]?.company.grossRevenue ?? ZERO;
    // A year of growth on 121: 121 × 1.21 = 146.41.
    expect(twelfth.toFixed(2)).toBe("146.41");
  });

  it("balances every month: assets = liabilities + equity", (): void => {
    for (const month of projected) {
      const difference: Decimal = (month.company.totalAssets ?? ZERO).minus(month.company.liabilitiesAndEquity ?? ZERO);
      expect(difference.abs().lessThan(d("0.000001"))).toBe(true);
    }
  });

  it("ties the cash flow to the change in cash", (): void => {
    let previousCash: Decimal = actuals()[23]?.company.cashAtMonthEnd ?? ZERO;
    for (const month of projected) {
      const cash: Decimal = month.company.cashAtMonthEnd ?? ZERO;
      expect(cash.minus(previousCash).minus(month.company.netCashChange ?? ZERO).abs().lessThan(d("0.000001"))).toBe(true);
      previousCash = cash;
    }
  });

  it("taxes profit at the effective rate and nothing in a loss", (): void => {
    const month: FinancialMonth | undefined = projected[0];
    const profit: Decimal = month?.company.operatingProfit ?? ZERO;
    expect(profit.greaterThan(ZERO)).toBe(true);
    expect(month?.company.incomeTax?.toFixed(6)).toBe(profit.times(drivers().company.incomeTaxRate.value).toFixed(6));
  });

  it("adds a feature's case on top, month 1 of the case being the first projected month", (): void => {
    const layer: FeatureLayer = {
      featureId: "pix",
      productId: "account",
      revenueLine: { category: "grossRevenue", lineId: "7" },
      costLine: { category: "costToServe", lineId: null },
      months: [
        { netRevenue: d("0"), costs: d("20") },
        { netRevenue: d("50"), costs: d("5") },
      ],
      revenueTaxRate: null,
    };
    const withFeature: FinancialMonth[] = projectProForma(actuals(), drivers(), [layer], 36);
    expect(withFeature[0]?.company.featureCosts?.toString()).toBe("20");
    expect(withFeature[1]?.company.featureNetRevenue?.toString()).toBe("50");
    expect(withFeature[2]?.features).toEqual([]);
    const ebitdaChange: Decimal = (withFeature[1]?.company.ebitda ?? ZERO).minus(projected[1]?.company.ebitda ?? ZERO);
    expect(ebitdaChange.toFixed(6)).toBe("45.000000");
    const impact: FeatureImpact[] = featureImpact(
      [aggregatePeriod(withFeature, { kind: "ltm", months: withFeature.slice(0, 12).map((month: FinancialMonth): string => month.month), fullLength: 12 })],
      [aggregatePeriod(projected, { kind: "ltm", months: projected.slice(0, 12).map((month: FinancialMonth): string => month.month), fullLength: 12 })],
    );
    expect(impact[0]?.netRevenue.toFixed(6)).toBe("50.000000");
    expect(impact[0]?.ebitda.toFixed(6)).toBe("25.000000");
    // Founder, 2026-12-04 ("4B"): the money lands on the product's lines.
    // The 50 of net revenue is grossed up at the product's 10% tax rate on
    // revenue: 55.56 of gross revenue on its own line "7", 5.56 of taxes;
    // the 5 of costs go to cost to serve.
    const before: FinancialMonth["products"][number] | undefined = projected[1]?.products[0];
    const after: FinancialMonth["products"][number] | undefined = withFeature[1]?.products[0];
    const grossAdded: Decimal = (after?.lines.grossRevenue ?? ZERO).minus(before?.lines.grossRevenue ?? ZERO);
    expect(grossAdded.toFixed(6)).toBe(d("50").dividedBy(d("0.9")).toFixed(6));
    const ownAdded: Decimal = (after?.details[0]?.value ?? ZERO).minus(before?.details[0]?.value ?? ZERO);
    expect(ownAdded.toFixed(6)).toBe(grossAdded.toFixed(6));
    expect((after?.lines.costToServe ?? ZERO).minus(before?.lines.costToServe ?? ZERO).toFixed(6)).toBe("5.000000");
    // A feature takes no working capital: cash moves by its profit alone.
    const cashChange: Decimal = (withFeature[1]?.company.cashAtMonthEnd ?? ZERO).minus(projected[1]?.company.cashAtMonthEnd ?? ZERO);
    const netIncomeChange: Decimal = sumNetIncome(withFeature.slice(0, 2)).minus(sumNetIncome(projected.slice(0, 2)));
    expect(cashChange.toFixed(6)).toBe(netIncomeChange.toFixed(6));
  });
});

function sumNetIncome(months: FinancialMonth[]): Decimal {
  let total: Decimal = ZERO;
  for (const month of months) {
    total = total.plus(month.company.netIncome ?? ZERO);
  }
  return total;
}

describe("lastMonthWithCash", (): void => {
  it("finds the month before cash runs out, or says it doesn't", (): void => {
    const months: FinancialMonth[] = actuals().slice(0, 3);
    expect(lastMonthWithCash(months)).toEqual({ month: "2025-03", runsOut: false });
    const last: FinancialMonth | undefined = months[2];
    if (last !== undefined) {
      last.company.cashAtMonthEnd = d("-1");
    }
    expect(lastMonthWithCash(months)).toEqual({ month: "2025-02", runsOut: true });
  });
});

describe("valueCompany", (): void => {
  it("discounts free cash flow and an exit-multiple terminal value, and adds cash", (): void => {
    // Two flat projected months, no discounting: easy to check by hand.
    const flat: FinancialMonth[] = actuals().slice(22).map((month: FinancialMonth): FinancialMonth => ({ ...month, projected: true }));
    const value: CompanyValue = valueCompany(actuals(), flat, { annualDiscountRate: d("0"), evSalesMultiple: d("2") });
    const freeCashFlow: Decimal = (flat[0]?.company.operatingCashFlow ?? ZERO).plus(flat[0]?.company.investingCashFlow ?? ZERO);
    expect(value.presentValueOfCashFlows.toString()).toBe(freeCashFlow.times(d("2")).toString());
    // Exit revenue: the two months' net revenue, 2 × 108.9 = 217.8; × 2 = 435.6.
    expect(value.terminalValue.toString()).toBe("435.6");
    expect(value.trailingNetRevenue.toString()).toBe("1306.8");
    expect(value.trailingValue.toString()).toBe("2613.6");
    expect(value.equityValue.toString()).toBe(value.enterpriseValue.plus(d("770")).toString());
  });

  it("is worth less at a higher discount rate", (): void => {
    const projected: FinancialMonth[] = projectProForma(actuals(), drivers(), [], 36);
    const low: CompanyValue = valueCompany(actuals(), projected, { annualDiscountRate: d("0.1"), evSalesMultiple: d("3") });
    const high: CompanyValue = valueCompany(actuals(), projected, { annualDiscountRate: d("0.2"), evSalesMultiple: d("3") });
    expect(high.enterpriseValue.lessThan(low.enterpriseValue)).toBe(true);
  });

  it("moves the rate by ±5 points and the multiple by ±1× in the sensitivity grid", (): void => {
    const projected: FinancialMonth[] = projectProForma(actuals(), drivers(), [], 36);
    const grid: SensitivityGrid = sensitivityGrid(actuals(), projected, { annualDiscountRate: d("0.2"), evSalesMultiple: d("3") });
    expect(grid.rates.map((rate: Decimal): string => rate.toString())).toEqual(["0.15", "0.2", "0.25"]);
    expect(grid.multiples.map((multiple: Decimal): string => multiple.toString())).toEqual(["2", "3", "4"]);
    const middle: Decimal | undefined = grid.values[1]?.[1];
    expect(middle?.toString()).toBe(valueCompany(actuals(), projected, { annualDiscountRate: d("0.2"), evSalesMultiple: d("3") }).enterpriseValue.toString());
  });
});

// A case's costs before the tax on profit (PRD 08): what it moves in the
// product's costs, recovered from its net impact.
describe("costsBeforeTax", (): void => {
  it("is net revenue less the profit before tax: 100 of revenue, 33 of net impact at 34% means 50 of costs", (): void => {
    expect(costsBeforeTax(decimalFromString("100"), decimalFromString("33"), decimalFromString("0.34"), decimalFromString("10")).toString()).toBe("50");
  });

  it("before launch is the case's own costs: −6.6 of net impact on no revenue at 34% means 10", (): void => {
    expect(costsBeforeTax(ZERO, decimalFromString("-6.6"), decimalFromString("0.34"), decimalFromString("10")).toString()).toBe("10");
  });

  it("falls back to the case's own cost lines when the rate leaves nothing", (): void => {
    expect(costsBeforeTax(decimalFromString("100"), decimalFromString("0"), decimalFromString("1"), decimalFromString("10")).toString()).toBe("10");
  });
});

describe("caseOnLines", (): void => {
  it("grosses up 90 of net revenue at 10% to 100, with 10 of taxes, and recovers the costs before tax", (): void => {
    const month: ReturnType<typeof caseOnLines> = caseOnLines(decimalFromString("90"), decimalFromString("26.4"), decimalFromString("5"), decimalFromString("0.1"), decimalFromString("0.34"));
    expect(month.grossRevenue.toString()).toBe("100");
    expect(month.revenueTaxes.toString()).toBe("10");
    expect(month.costs.toString()).toBe("50");
  });

  it("keeps only the case's own costs without its tax rate on profit", (): void => {
    expect(caseOnLines(decimalFromString("90"), decimalFromString("26.4"), decimalFromString("5"), decimalFromString("0.1"), null).costs.toString()).toBe("5");
  });
});
