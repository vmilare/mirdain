import { writeFileSync } from "node:fs";
import { valueKey, writeStatements } from "../src/io/statements-excel.ts";
import type { ProductName } from "../src/io/statements-excel.ts";
import { decimalFromInteger, decimalFromString, ZERO } from "../src/model/decimal.ts";
import type { Decimal } from "../src/model/decimal.ts";
import type { CompanyLine, ProductLine } from "../src/model/company/statements.ts";
import { DIGITAL_ACCOUNT, DIGITAL_ACCOUNT_MONTHS, PARTNER_CREDIT, PARTNER_CREDIT_MONTHS } from "./taruma-portfolio.ts";
import type { DemoMonth } from "./taruma-portfolio.ts";

// Tarumã's past 24 months as Finance would upload them in company setup
// (PRD 02). All fictional (core principle 6). The last 12 months agree with
// the products' figures already in the app (revenue, cost to serve,
// acquisition); the 12 before are the same business, smaller, growing
// about 1.6% a month. One planted issue (R5): in August 2025 the digital
// account's taxes on revenue were booked twice, so that month's rate is
// double the usual one. It falls outside the 12 months the profile reads.
//
// The shape is a funded scale-up (reworked 2026-12-04): losses narrowing
// toward EBITDA break-even as revenue outgrows a large fixed base (people,
// platform, overhead), modest capex (capitalised software), a Series C in
// mid-2025, and about two and a half years of runway at the end.

export const DEMO_STATEMENTS_PATH: string = "data/taruma-statements.xlsx";
export const PLANTED_ISSUE_MONTH: string = "2025-08";

interface ProductFacts {
  product: ProductName;
  months: DemoMonth[];
  // The product's own tax on revenue: PIS/COFINS and ISS on fees for the
  // account; PIS/COFINS on financial revenue for credit.
  revenueTaxRate: Decimal;
  fixedCostsPerMonth: Decimal;
}

const PRODUCTS: ProductFacts[] = [
  {
    product: { id: DIGITAL_ACCOUNT.id, name: DIGITAL_ACCOUNT.details.name },
    months: DIGITAL_ACCOUNT_MONTHS,
    revenueTaxRate: decimalFromString("0.0965"),
    fixedCostsPerMonth: decimalFromString("55000000"),
  },
  {
    product: { id: PARTNER_CREDIT.id, name: PARTNER_CREDIT.details.name },
    months: PARTNER_CREDIT_MONTHS,
    revenueTaxRate: decimalFromString("0.0465"),
    fixedCostsPerMonth: decimalFromString("620000"),
  },
];

// The tax on profit: IRPJ and CSLL. A month with a loss pays none (and
// Tarumã has made no profit yet, so the profile keeps the standard rate).
const INCOME_TAX_RATE: Decimal = decimalFromString("0.34");
const MONTHLY_GROWTH: Decimal = decimalFromString("1.016");

// The balance sheet the month before the file starts (October 2024), and
// how it moves (all fictional, core principle 6). Customer balances are
// held 1:1 in safeguarded funds (a payment institution's rule), so they
// net out of cash. Share capital is what makes the opening sheet balance;
// the Series C adds to it.
const CASH_AT_START: Decimal = decimalFromString("270000000");
const OPENING_FIXED_ASSETS: Decimal = decimalFromString("130000000");
const OPENING_RETAINED_EARNINGS: Decimal = decimalFromString("-610000000");
const CUSTOMER_BALANCES_AT_START: Decimal = decimalFromString("1150000000");
const SERIES_C_MONTH: string = "2025-05";
const SERIES_C: Decimal = decimalFromString("350000000");
// Capex is capitalised software and equipment, a share of net revenue;
// fixed assets depreciate over 4 years. Receivables are a month of gross
// revenue (card interchange and partner fees settle monthly); payables
// about three weeks of cash costs.
const CAPEX_SHARE: Decimal = decimalFromString("0.06");
const DEPRECIATION_MONTHS: Decimal = decimalFromInteger(48);
const RECEIVABLES_MONTHS: Decimal = decimalFromInteger(1);
const PAYABLES_SHARE: Decimal = decimalFromString("0.7");

export function demoStatementMonths(): string[] {
  const months: string[] = [];
  for (let index: number = 0; index < 24; index++) {
    const year: number = 2024 + Math.floor((10 + index) / 12);
    const month: number = ((10 + index) % 12) + 1;
    months.push(`${year}-${String(month).padStart(2, "0")}`);
  }
  return months;
}

export function demoStatementValues(): Map<string, Decimal> {
  const values: Map<string, Decimal> = new Map<string, Decimal>();
  const months: string[] = demoStatementMonths();
  const profitByMonth: Map<string, Decimal> = new Map<string, Decimal>();
  const grossByMonth: Map<string, Decimal> = new Map<string, Decimal>();
  const cashCostsByMonth: Map<string, Decimal> = new Map<string, Decimal>();
  const netRevenueByMonth: Map<string, Decimal> = new Map<string, Decimal>();
  for (const facts of PRODUCTS) {
    for (let index: number = 0; index < months.length; index++) {
      const month: string = months[index] ?? "";
      const lines: Map<ProductLine, Decimal> = productMonth(facts, index, month);
      let profit: Decimal = profitByMonth.get(month) ?? ZERO;
      for (const [line, value] of lines) {
        values.set(valueKey(month, facts.product.id, line), value);
        profit = line === "grossRevenue" ? profit.plus(value) : profit.minus(value);
        if (line === "grossRevenue") {
          grossByMonth.set(month, (grossByMonth.get(month) ?? ZERO).plus(value));
          netRevenueByMonth.set(month, (netRevenueByMonth.get(month) ?? ZERO).plus(value));
        } else if (line === "revenueTaxes") {
          netRevenueByMonth.set(month, (netRevenueByMonth.get(month) ?? ZERO).minus(value));
          cashCostsByMonth.set(month, (cashCostsByMonth.get(month) ?? ZERO).plus(value));
        } else {
          cashCostsByMonth.set(month, (cashCostsByMonth.get(month) ?? ZERO).plus(value));
        }
      }
      profitByMonth.set(month, profit);
    }
  }
  addCompanyLines(values, months, { profit: profitByMonth, gross: grossByMonth, netRevenue: netRevenueByMonth, cashCosts: cashCostsByMonth });
  return values;
}

interface MonthlyTotals {
  // The products' profit before depreciation and tax on profit.
  profit: Map<string, Decimal>;
  gross: Map<string, Decimal>;
  netRevenue: Map<string, Decimal>;
  cashCosts: Map<string, Decimal>;
}

// The company's own lines, month by month: depreciation and tax on profit,
// the balance sheet and the cash flow. Every figure is rounded first and
// the rest derived from the rounded ones, so the statements tie exactly.
// Cash is what the flows leave: profit, working capital, capex, the raise.
function addCompanyLines(values: Map<string, Decimal>, months: string[], totals: MonthlyTotals): void {
  const first: string = months[0] ?? "";
  let cash: Decimal = CASH_AT_START;
  let receivables: Decimal = roundCents((totals.gross.get(first) ?? ZERO).times(RECEIVABLES_MONTHS).dividedBy(MONTHLY_GROWTH));
  let fixedAssets: Decimal = OPENING_FIXED_ASSETS;
  let retainedEarnings: Decimal = OPENING_RETAINED_EARNINGS;
  let payables: Decimal = roundCents((totals.cashCosts.get(first) ?? ZERO).times(PAYABLES_SHARE).dividedBy(MONTHLY_GROWTH));
  // Assets = liabilities + equity at the opening, with the customer
  // balances and their funds cancelling out.
  let shareCapital: Decimal = cash.plus(receivables).plus(fixedAssets).minus(payables).minus(retainedEarnings);
  for (let index: number = 0; index < months.length; index++) {
    const month: string = months[index] ?? "";
    const depreciation: Decimal = roundCents(fixedAssets.dividedBy(DEPRECIATION_MONTHS));
    const profitBeforeTax: Decimal = (totals.profit.get(month) ?? ZERO).minus(depreciation);
    const incomeTax: Decimal = profitBeforeTax.greaterThan(ZERO) ? roundCents(profitBeforeTax.times(INCOME_TAX_RATE)) : ZERO;
    const netIncome: Decimal = profitBeforeTax.minus(incomeTax);
    const newReceivables: Decimal = roundCents((totals.gross.get(month) ?? ZERO).times(RECEIVABLES_MONTHS));
    const newPayables: Decimal = roundCents((totals.cashCosts.get(month) ?? ZERO).times(PAYABLES_SHARE));
    // More receivables take cash; more payables free it.
    const workingCapital: Decimal = newPayables.minus(payables).minus(newReceivables.minus(receivables));
    const capex: Decimal = roundCents((totals.netRevenue.get(month) ?? ZERO).times(CAPEX_SHARE));
    const equityRaised: Decimal = month === SERIES_C_MONTH ? SERIES_C : ZERO;
    // Cash identity: Δcash = net income + depreciation + working capital − capex + equity raised.
    cash = cash.plus(netIncome).plus(depreciation).plus(workingCapital).minus(capex).plus(equityRaised);
    receivables = newReceivables;
    payables = newPayables;
    fixedAssets = fixedAssets.plus(capex).minus(depreciation);
    retainedEarnings = retainedEarnings.plus(netIncome);
    shareCapital = shareCapital.plus(equityRaised);
    const balances: Decimal = roundCents(CUSTOMER_BALANCES_AT_START.times(MONTHLY_GROWTH.pow(index)));
    const lines: [CompanyLine, Decimal][] = [
      ["depreciation", depreciation],
      ["incomeTax", incomeTax],
      ["cashAtMonthEnd", cash],
      ["customerFunds", balances],
      ["receivables", receivables],
      ["fixedAssets", fixedAssets],
      ["customerBalances", balances],
      ["payables", payables],
      ["shareCapital", shareCapital],
      ["retainedEarnings", retainedEarnings],
      ["workingCapitalChange", workingCapital],
      ["capex", capex],
      ["equityRaised", equityRaised],
    ];
    for (const [line, value] of lines) {
      values.set(valueKey(month, null, line), value);
    }
  }
}

function productMonth(facts: ProductFacts, index: number, month: string): Map<ProductLine, Decimal> {
  const known: DemoMonth | undefined = facts.months.find((item: DemoMonth): boolean => item.month === month);
  const first: DemoMonth | undefined = facts.months[0];
  if (first === undefined) {
    throw new Error(`No figures for ${facts.product.id}`);
  }
  // Before the figures in the app: the first known month, shrunk by the
  // growth for each month earlier.
  const monthsBefore: number = 12 - index;
  const shrink: Decimal = known === undefined ? MONTHLY_GROWTH.pow(monthsBefore) : decimalFromInteger(1);
  const source: DemoMonth = known ?? first;
  const revenue: Decimal = roundCents(decimalFromString(source.revenue).dividedBy(shrink));
  let taxes: Decimal = roundCents(revenue.times(facts.revenueTaxRate));
  if (month === PLANTED_ISSUE_MONTH && facts.product.id === DIGITAL_ACCOUNT.id) {
    taxes = taxes.times(decimalFromInteger(2));
  }
  const fixedGrowth: Decimal = decimalFromString("1.004").pow(index - 12);
  const lines: Map<ProductLine, Decimal> = new Map<ProductLine, Decimal>();
  lines.set("grossRevenue", revenue);
  lines.set("revenueTaxes", taxes);
  lines.set("costToServe", roundCents(decimalFromString(source.costToServe).dividedBy(shrink)));
  lines.set("acquisitionCost", roundCents(decimalFromString(source.acquisitionSpend).dividedBy(shrink)));
  lines.set("fixedCosts", roundCents(facts.fixedCostsPerMonth.times(fixedGrowth)));
  return lines;
}

function roundCents(value: Decimal): Decimal {
  return value.toDecimalPlaces(2);
}

export async function writeDemoStatements(path: string): Promise<void> {
  const products: ProductName[] = PRODUCTS.map((facts: ProductFacts): ProductName => facts.product);
  const file: Buffer = await writeStatements(products, [], demoStatementMonths(), demoStatementValues(), "en");
  writeFileSync(path, file);
}
