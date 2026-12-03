import { decimalFromInteger, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";

// Company setup (PRD 02): what the company's own past statements say. Pure
// (core principle 1): the same rows always give the same profile, checks,
// replay and runway. The statements come from the file Finance uploads,
// read as they are; every number here is computed from them.

// The income statement's lines, per product and month (R3).
export type ProductLine = "grossRevenue" | "revenueTaxes" | "costToServe" | "acquisitionCost" | "fixedCosts";
// The company's lines, per month.
export type CompanyLine = "incomeTax" | "cashAtMonthEnd";
export type StatementLine = ProductLine | CompanyLine;

export const PRODUCT_LINES: ProductLine[] = ["grossRevenue", "revenueTaxes", "costToServe", "acquisitionCost", "fixedCosts"];
export const COMPANY_LINES: CompanyLine[] = ["incomeTax", "cashAtMonthEnd"];

// One figure of the file: its month ("YYYY-MM"), its product (null for a
// company line), its line, its value, and the cell it was read from.
export interface StatementRow {
  month: string;
  productId: string | null;
  line: StatementLine;
  value: Decimal;
  cell: string;
}

// A computed value and the cells it came from (R4: each item points to its
// sheet and cell).
export interface Derived {
  value: Decimal;
  months: number;
  cells: string[];
}

export interface ProductProfile {
  productId: string;
  // Taxes on revenue ÷ gross revenue, over the last months.
  revenueTaxRate: Derived | null;
  // The average month of fixed costs, over the last months.
  fixedCostsPerMonth: Derived | null;
}

export interface ProfileValues {
  products: ProductProfile[];
  // Tax on profit ÷ profit before tax, for the company, over the last months;
  // null when the company made no profit to tax.
  incomeTaxRate: Derived | null;
  // The months the profile reads: the last ones of the file.
  fromMonth: string | null;
  toMonth: string | null;
}

export const PROFILE_MONTHS: number = 12;

// The profile the statements give, over their last 12 months.
export function profileFrom(rows: StatementRow[], productIds: string[]): ProfileValues {
  const months: string[] = lastMonths(monthsOf(rows), PROFILE_MONTHS);
  const inWindow: StatementRow[] = rows.filter((row: StatementRow): boolean => months.includes(row.month));
  const products: ProductProfile[] = [];
  let profitBeforeTax: Decimal = ZERO;
  const profitCells: string[] = [];
  for (const productId of productIds) {
    const own: StatementRow[] = inWindow.filter((row: StatementRow): boolean => row.productId === productId);
    const gross: Total = totalOf(own, "grossRevenue");
    const taxes: Total = totalOf(own, "revenueTaxes");
    const fixed: Total = totalOf(own, "fixedCosts");
    products.push({
      productId: productId,
      revenueTaxRate: gross.sum.isZero() ? null : { value: taxes.sum.dividedBy(gross.sum), months: months.length, cells: taxes.cells.concat(gross.cells) },
      fixedCostsPerMonth: fixed.count === 0 ? null : { value: fixed.sum.dividedBy(decimalFromInteger(fixed.count)), months: fixed.count, cells: fixed.cells },
    });
    for (const line of PRODUCT_LINES) {
      const total: Total = totalOf(own, line);
      profitBeforeTax = line === "grossRevenue" ? profitBeforeTax.plus(total.sum) : profitBeforeTax.minus(total.sum);
      for (const cell of total.cells) {
        profitCells.push(cell);
      }
    }
  }
  const incomeTax: Total = totalOf(inWindow.filter((row: StatementRow): boolean => row.productId === null), "incomeTax");
  return {
    products: products,
    incomeTaxRate: profitBeforeTax.greaterThan(ZERO) ? { value: incomeTax.sum.dividedBy(profitBeforeTax), months: months.length, cells: incomeTax.cells } : null,
    fromMonth: months[0] ?? null,
    toMonth: months[months.length - 1] ?? null,
  };
}

// ---------- Checks (R5) ----------

export type StatementIssue =
  | { kind: "missing"; month: string; productId: string | null; line: StatementLine }
  | { kind: "negative"; month: string; productId: string | null; line: StatementLine; cell: string }
  | { kind: "tax-rate-outlier"; month: string; productId: string; rate: Decimal; typical: Decimal; cells: string[] };

// How far a month's tax-on-revenue rate may stray from the product's
// typical (median) rate before it's flagged: a quarter of it.
const OUTLIER_SHARE: Decimal = decimalFromInteger(1).dividedBy(decimalFromInteger(4));

export function checkStatements(rows: StatementRow[], productIds: string[]): StatementIssue[] {
  const issues: StatementIssue[] = [];
  const months: string[] = monthsOf(rows);
  for (const month of months) {
    for (const productId of productIds) {
      for (const line of PRODUCT_LINES) {
        if (!rows.some((row: StatementRow): boolean => row.month === month && row.productId === productId && row.line === line)) {
          issues.push({ kind: "missing", month: month, productId: productId, line: line });
        }
      }
    }
    for (const line of COMPANY_LINES) {
      if (!rows.some((row: StatementRow): boolean => row.month === month && row.productId === null && row.line === line)) {
        issues.push({ kind: "missing", month: month, productId: null, line: line });
      }
    }
  }
  for (const row of rows) {
    if (row.value.lessThan(ZERO) && row.line !== "incomeTax") {
      issues.push({ kind: "negative", month: row.month, productId: row.productId, line: row.line, cell: row.cell });
    }
  }
  for (const productId of productIds) {
    pushAll(issues, taxOutliers(rows, productId, months));
  }
  return issues;
}

function taxOutliers(rows: StatementRow[], productId: string, months: string[]): StatementIssue[] {
  const rates: { month: string; rate: Decimal; cells: string[] }[] = [];
  for (const month of months) {
    const gross: StatementRow | undefined = rows.find((row: StatementRow): boolean => row.month === month && row.productId === productId && row.line === "grossRevenue");
    const taxes: StatementRow | undefined = rows.find((row: StatementRow): boolean => row.month === month && row.productId === productId && row.line === "revenueTaxes");
    if (gross !== undefined && taxes !== undefined && !gross.value.isZero()) {
      rates.push({ month: month, rate: taxes.value.dividedBy(gross.value), cells: [taxes.cell, gross.cell] });
    }
  }
  const typical: Decimal | null = median(rates.map((item: { rate: Decimal }): Decimal => item.rate));
  if (typical === null || typical.isZero()) {
    return [];
  }
  const issues: StatementIssue[] = [];
  for (const item of rates) {
    if (item.rate.minus(typical).abs().greaterThan(typical.times(OUTLIER_SHARE))) {
      issues.push({ kind: "tax-rate-outlier", month: item.month, productId: productId, rate: item.rate, typical: typical, cells: item.cells });
    }
  }
  return issues;
}

// ---------- Reconciliation (R6) ----------

// A month's revenue replayed from the product's own figures (active users,
// balances, yield, card spend, interchange), against the statements.
export interface ReplayMonth {
  month: string;
  replayed: Decimal;
  reported: Decimal;
  // reported − replayed, and that as a share of reported.
  difference: Decimal;
  share: Decimal;
  matches: boolean;
}

// Within 2% counts as a match: rounding, timing and small revenue lines
// the product model leaves out.
export const MATCH_SHARE: Decimal = decimalFromInteger(2).dividedBy(decimalFromInteger(100));

export function replayRevenue(replayed: Map<string, Decimal>, rows: StatementRow[], productId: string): ReplayMonth[] {
  const months: ReplayMonth[] = [];
  for (const [month, value] of replayed) {
    const reported: StatementRow | undefined = rows.find((row: StatementRow): boolean => row.month === month && row.productId === productId && row.line === "grossRevenue");
    if (reported === undefined || reported.value.isZero()) {
      continue;
    }
    const difference: Decimal = reported.value.minus(value);
    const share: Decimal = difference.dividedBy(reported.value);
    months.push({ month: month, replayed: value, reported: reported.value, difference: difference, share: share, matches: share.abs().lessThanOrEqualTo(MATCH_SHARE) });
  }
  months.sort((a: ReplayMonth, b: ReplayMonth): number => a.month.localeCompare(b.month));
  return months;
}

// ---------- Cash burn and runway (R11) ----------

export interface Runway {
  cash: Decimal | null;
  asOf: string | null;
  // The average monthly fall in cash over the last 3 months; null when cash
  // didn't fall.
  burnPerMonth: Decimal | null;
  // cash ÷ burn, in months; null without a burn.
  months: Decimal | null;
  series: { month: string; cash: Decimal }[];
  // Cash going forward at the same burn, month by month, until it runs out
  // (at most PROJECTION_LIMIT months); empty without a burn.
  projection: { month: string; cash: Decimal }[];
  // The last month with cash left; null without a burn.
  lastMonthWithCash: string | null;
}

export const PROJECTION_LIMIT: number = 60;

export const BURN_MONTHS: number = 3;

export function runwayFrom(rows: StatementRow[]): Runway {
  const series: { month: string; cash: Decimal }[] = [];
  for (const row of rows) {
    if (row.productId === null && row.line === "cashAtMonthEnd") {
      series.push({ month: row.month, cash: row.value });
    }
  }
  series.sort((a: { month: string }, b: { month: string }): number => a.month.localeCompare(b.month));
  const latest: { month: string; cash: Decimal } | undefined = series[series.length - 1];
  const before: { month: string; cash: Decimal } | undefined = series[series.length - 1 - BURN_MONTHS];
  if (latest === undefined) {
    return { cash: null, asOf: null, burnPerMonth: null, months: null, series: series, projection: [], lastMonthWithCash: null };
  }
  const noBurn: Runway = { cash: latest.cash, asOf: latest.month, burnPerMonth: null, months: null, series: series, projection: [], lastMonthWithCash: null };
  if (before === undefined) {
    return noBurn;
  }
  const fall: Decimal = before.cash.minus(latest.cash).dividedBy(decimalFromInteger(BURN_MONTHS));
  if (fall.lessThanOrEqualTo(ZERO)) {
    return noBurn;
  }
  const projection: { month: string; cash: Decimal }[] = [];
  let cash: Decimal = latest.cash;
  let month: string = latest.month;
  let lastMonthWithCash: string = latest.month;
  for (let step: number = 0; step < PROJECTION_LIMIT && cash.greaterThan(ZERO); step++) {
    month = nextMonth(month);
    cash = cash.minus(fall);
    projection.push({ month: month, cash: cash.greaterThan(ZERO) ? cash : ZERO });
    if (cash.greaterThan(ZERO)) {
      lastMonthWithCash = month;
    }
  }
  return { cash: latest.cash, asOf: latest.month, burnPerMonth: fall, months: latest.cash.dividedBy(fall), series: series, projection: projection, lastMonthWithCash: lastMonthWithCash };
}

// "2026-12" → "2027-01".
export function nextMonth(month: string): string {
  const year: number = Number(month.slice(0, 4));
  const number: number = Number(month.slice(5, 7));
  if (number === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(number + 1).padStart(2, "0")}`;
}

// ---------- Helpers ----------

interface Total {
  sum: Decimal;
  count: number;
  cells: string[];
}

function totalOf(rows: StatementRow[], line: StatementLine): Total {
  let sum: Decimal = ZERO;
  let count: number = 0;
  const cells: string[] = [];
  for (const row of rows) {
    if (row.line === line) {
      sum = sum.plus(row.value);
      count += 1;
      cells.push(row.cell);
    }
  }
  return { sum: sum, count: count, cells: cells };
}

export function monthsOf(rows: StatementRow[]): string[] {
  const months: string[] = [];
  for (const row of rows) {
    if (!months.includes(row.month)) {
      months.push(row.month);
    }
  }
  months.sort();
  return months;
}

function lastMonths(months: string[], count: number): string[] {
  return months.slice(Math.max(0, months.length - count));
}

function median(values: Decimal[]): Decimal | null {
  if (values.length === 0) {
    return null;
  }
  const sorted: Decimal[] = values.slice().sort((a: Decimal, b: Decimal): number => a.comparedTo(b));
  const middle: number = Math.floor(sorted.length / 2);
  const upper: Decimal | undefined = sorted[middle];
  const lower: Decimal | undefined = sorted[middle - 1];
  if (upper === undefined) {
    return null;
  }
  if (sorted.length % 2 === 1 || lower === undefined) {
    return upper;
  }
  return lower.plus(upper).dividedBy(decimalFromInteger(2));
}

function pushAll(target: StatementIssue[], items: StatementIssue[]): void {
  for (const item of items) {
    target.push(item);
  }
}
