import { writeFileSync } from "node:fs";
import { valueKey, writeStatements } from "../src/io/statements-excel.ts";
import type { ProductName } from "../src/io/statements-excel.ts";
import { decimalFromInteger, decimalFromString, ZERO } from "../src/model/decimal.ts";
import type { Decimal } from "../src/model/decimal.ts";
import type { ProductLine } from "../src/model/company/statements.ts";
import { DIGITAL_ACCOUNT, DIGITAL_ACCOUNT_MONTHS, PARTNER_CREDIT, PARTNER_CREDIT_MONTHS } from "./taruma-portfolio.ts";
import type { DemoMonth } from "./taruma-portfolio.ts";

// Tarumã's past 24 months as Finance would upload them in company setup
// (PRD 02). All fictional (core principle 6). The last 12 months agree with
// the products' figures already in the app (revenue, cost to serve,
// acquisition); the 12 before are the same business, smaller, growing
// about 1.6% a month. One planted issue (R5): in August 2025 the digital
// account's taxes on revenue were booked twice, so that month's rate is
// double the usual one. It falls outside the 12 months the profile reads.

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
    fixedCostsPerMonth: decimalFromString("27400000"),
  },
  {
    product: { id: PARTNER_CREDIT.id, name: PARTNER_CREDIT.details.name },
    months: PARTNER_CREDIT_MONTHS,
    revenueTaxRate: decimalFromString("0.0465"),
    fixedCostsPerMonth: decimalFromString("620000"),
  },
];

// The tax on profit actually paid, after incentives: below the 34% rate.
const EFFECTIVE_INCOME_TAX: Decimal = decimalFromString("0.31");
const MONTHLY_GROWTH: Decimal = decimalFromString("1.016");
// Cash falls as the company funds the partner credit book and builds its
// platform: investment, not the income statement.
const CASH_AT_START: Decimal = decimalFromString("640000000");
const CASH_FALL_PER_MONTH: Decimal = decimalFromString("11800000");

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
  for (const facts of PRODUCTS) {
    for (let index: number = 0; index < months.length; index++) {
      const month: string = months[index] ?? "";
      const lines: Map<ProductLine, Decimal> = productMonth(facts, index, month);
      let profit: Decimal = profitByMonth.get(month) ?? ZERO;
      for (const [line, value] of lines) {
        values.set(valueKey(month, facts.product.id, line), value);
        profit = line === "grossRevenue" ? profit.plus(value) : profit.minus(value);
      }
      profitByMonth.set(month, profit);
    }
  }
  for (let index: number = 0; index < months.length; index++) {
    const month: string = months[index] ?? "";
    const profit: Decimal = profitByMonth.get(month) ?? ZERO;
    values.set(valueKey(month, null, "incomeTax"), roundCents(profit.times(EFFECTIVE_INCOME_TAX)));
    values.set(valueKey(month, null, "cashAtMonthEnd"), roundCents(CASH_AT_START.minus(CASH_FALL_PER_MONTH.times(decimalFromInteger(index + 1)))));
  }
  return values;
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
  const file: Buffer = await writeStatements(products, demoStatementMonths(), demoStatementValues(), "en");
  writeFileSync(path, file);
}
