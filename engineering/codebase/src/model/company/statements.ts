import { decimalFromInteger, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";

// Company setup (PRD 02): what the company's own past statements say. Pure
// (core principle 1): the same rows always give the same profile, checks,
// replay and runway. The statements come from the file Finance uploads,
// read as they are; every number here is computed from them.

// The income statement's lines, per product and month (R3).
export type ProductLine = "grossRevenue" | "revenueTaxes" | "costToServe" | "acquisitionCost" | "fixedCosts";
// The company's lines, per month: the rest of the income statement, the
// balance sheet at month end, and the cash flow statement (R3, 2026-12-03).
// Costs and capex are entered as positive amounts, the way FP&A sheets
// usually hold them; the statements show their sign.
export type IncomeLine = "depreciation" | "incomeTax";
export type BalanceLine = "cashAtMonthEnd" | "customerFunds" | "receivables" | "fixedAssets" | "customerBalances" | "payables" | "shareCapital" | "retainedEarnings";
export type CashFlowLine = "workingCapitalChange" | "capex" | "equityRaised";
export type CompanyLine = IncomeLine | BalanceLine | CashFlowLine;
export type StatementLine = ProductLine | CompanyLine;

// The three statements, each a sheet of the workbook.
export type StatementKind = "income" | "balance" | "cashFlow";

export const PRODUCT_LINES: ProductLine[] = ["grossRevenue", "revenueTaxes", "costToServe", "acquisitionCost", "fixedCosts"];
export const INCOME_LINES: IncomeLine[] = ["depreciation", "incomeTax"];
export const BALANCE_LINES: BalanceLine[] = ["cashAtMonthEnd", "customerFunds", "receivables", "fixedAssets", "customerBalances", "payables", "shareCapital", "retainedEarnings"];
export const CASH_FLOW_LINES: CashFlowLine[] = ["workingCapitalChange", "capex", "equityRaised"];
export const COMPANY_LINES: CompanyLine[] = (INCOME_LINES as CompanyLine[]).concat(BALANCE_LINES, CASH_FLOW_LINES);
export const STATEMENT_LINES: StatementLine[] = (PRODUCT_LINES as StatementLine[]).concat(COMPANY_LINES);

// Lines every month must have. The rest of the balance sheet and the cash
// flow are checked only when the file has them at all: a company that
// uploads just its income statement and cash still gets its profile.
const REQUIRED_COMPANY_LINES: CompanyLine[] = ["incomeTax", "cashAtMonthEnd"];

// Lines that may be negative: tax on profit (a credit), the change in
// working capital (cash it took or freed) and retained earnings (losses).
const SIGNED_LINES: StatementLine[] = ["incomeTax", "workingCapitalChange", "retainedEarnings"];

export function statementOf(line: StatementLine): StatementKind {
  for (const balance of BALANCE_LINES) {
    if (balance === line) {
      return "balance";
    }
  }
  for (const cashFlow of CASH_FLOW_LINES) {
    if (cashFlow === line) {
      return "cashFlow";
    }
  }
  return "income";
}

// One figure of the file: its month ("YYYY-MM"), its product (null for a
// company line), its line, its value, and the cell it was read from.
// A product's own P&L line (founder, 2026-12-04: "Interchange revenue",
// "Credit losses") is read with its type as `line` and its id as `lineId`:
// every calculation adds a type's rows up, so a product's own lines sit
// inside revenue, cost to serve and so on, and the subtotals stay right.
export interface StatementRow {
  month: string;
  productId: string | null;
  line: StatementLine;
  // The product's own line; null for one of the five standard lines and
  // for company lines.
  lineId: string | null;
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
      fixedCostsPerMonth: fixedPerMonth(own, fixed),
    });
    for (const line of PRODUCT_LINES) {
      const total: Total = totalOf(own, line);
      profitBeforeTax = line === "grossRevenue" ? profitBeforeTax.plus(total.sum) : profitBeforeTax.minus(total.sum);
      for (const cell of total.cells) {
        profitCells.push(cell);
      }
    }
  }
  const companyRows: StatementRow[] = inWindow.filter((row: StatementRow): boolean => row.productId === null);
  // Depreciation is a cost before tax too.
  const depreciation: Total = totalOf(companyRows, "depreciation");
  profitBeforeTax = profitBeforeTax.minus(depreciation.sum);
  const incomeTax: Total = totalOf(companyRows, "incomeTax");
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
  | { kind: "tax-rate-outlier"; month: string; productId: string; rate: Decimal; typical: Decimal; cells: string[] }
  // Assets ≠ liabilities + equity.
  | { kind: "balance-sheet-off"; month: string; assets: Decimal; liabilitiesAndEquity: Decimal; difference: Decimal }
  // The cash flow statement's net change ≠ the change in cash on the balance sheet.
  | { kind: "cash-flow-tie"; month: string; fromCashFlow: Decimal; fromBalanceSheet: Decimal; difference: Decimal };

// Rounding the statements may carry before a tie counts as broken: R$ 1.
export const TIE_TOLERANCE: Decimal = decimalFromInteger(1);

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
      const expected: boolean = REQUIRED_COMPANY_LINES.includes(line) || rows.some((row: StatementRow): boolean => row.productId === null && row.line === line);
      if (expected && !rows.some((row: StatementRow): boolean => row.month === month && row.productId === null && row.line === line)) {
        issues.push({ kind: "missing", month: month, productId: null, line: line });
      }
    }
  }
  for (const row of rows) {
    if (row.value.lessThan(ZERO) && !SIGNED_LINES.includes(row.line)) {
      issues.push({ kind: "negative", month: row.month, productId: row.productId, line: row.line, cell: row.cell });
    }
  }
  for (const productId of productIds) {
    pushAll(issues, taxOutliers(rows, productId, months));
  }
  pushAll(issues, balanceSheetTies(rows, months));
  pushAll(issues, cashFlowTies(rows, productIds, months));
  return issues;
}

// The value of a company line in a month, or null when the file lacks it.
function companyValue(rows: StatementRow[], month: string, line: CompanyLine): Decimal | null {
  const row: StatementRow | undefined = rows.find((item: StatementRow): boolean => item.month === month && item.productId === null && item.line === line);
  return row === undefined ? null : row.value;
}

// Each month with a full balance sheet must balance: assets = liabilities +
// equity, within the tolerance.
function balanceSheetTies(rows: StatementRow[], months: string[]): StatementIssue[] {
  const issues: StatementIssue[] = [];
  for (const month of months) {
    const values: (Decimal | null)[] = BALANCE_LINES.map((line: BalanceLine): Decimal | null => companyValue(rows, month, line));
    if (values.some((value: Decimal | null): boolean => value === null)) {
      continue;
    }
    const assets: Decimal = sumLines(rows, month, ["cashAtMonthEnd", "customerFunds", "receivables", "fixedAssets"]);
    const liabilitiesAndEquity: Decimal = sumLines(rows, month, ["customerBalances", "payables", "shareCapital", "retainedEarnings"]);
    const difference: Decimal = assets.minus(liabilitiesAndEquity);
    if (difference.abs().greaterThan(TIE_TOLERANCE)) {
      issues.push({ kind: "balance-sheet-off", month: month, assets: assets, liabilitiesAndEquity: liabilitiesAndEquity, difference: difference });
    }
  }
  return issues;
}

// From the second month on, with a cash flow statement: net income +
// depreciation + change in working capital − capex + equity raised must
// equal this month's cash minus last month's.
function cashFlowTies(rows: StatementRow[], productIds: string[], months: string[]): StatementIssue[] {
  const issues: StatementIssue[] = [];
  for (let index: number = 1; index < months.length; index++) {
    const month: string = months[index] ?? "";
    const workingCapital: Decimal | null = companyValue(rows, month, "workingCapitalChange");
    const capex: Decimal | null = companyValue(rows, month, "capex");
    const cash: Decimal | null = companyValue(rows, month, "cashAtMonthEnd");
    const cashBefore: Decimal | null = companyValue(rows, months[index - 1] ?? "", "cashAtMonthEnd");
    if (workingCapital === null || capex === null || cash === null || cashBefore === null) {
      continue;
    }
    const depreciation: Decimal = companyValue(rows, month, "depreciation") ?? ZERO;
    const equity: Decimal = companyValue(rows, month, "equityRaised") ?? ZERO;
    const fromCashFlow: Decimal = netIncomeOf(rows, productIds, month).plus(depreciation).plus(workingCapital).minus(capex).plus(equity);
    const fromBalanceSheet: Decimal = cash.minus(cashBefore);
    const difference: Decimal = fromCashFlow.minus(fromBalanceSheet);
    if (difference.abs().greaterThan(TIE_TOLERANCE)) {
      issues.push({ kind: "cash-flow-tie", month: month, fromCashFlow: fromCashFlow, fromBalanceSheet: fromBalanceSheet, difference: difference });
    }
  }
  return issues;
}

// A month's net income from the file: every product's revenue less its
// costs, less depreciation and tax on profit.
export function netIncomeOf(rows: StatementRow[], productIds: string[], month: string): Decimal {
  let result: Decimal = ZERO;
  for (const row of rows) {
    if (row.month !== month) {
      continue;
    }
    if (row.productId !== null && productIds.includes(row.productId)) {
      result = row.line === "grossRevenue" ? result.plus(row.value) : result.minus(row.value);
    }
    if (row.productId === null && (row.line === "depreciation" || row.line === "incomeTax")) {
      result = result.minus(row.value);
    }
  }
  return result;
}

function sumLines(rows: StatementRow[], month: string, lines: CompanyLine[]): Decimal {
  let sum: Decimal = ZERO;
  for (const line of lines) {
    sum = sum.plus(companyValue(rows, month, line) ?? ZERO);
  }
  return sum;
}

function taxOutliers(rows: StatementRow[], productId: string, months: string[]): StatementIssue[] {
  const rates: { month: string; rate: Decimal; cells: string[] }[] = [];
  for (const month of months) {
    const gross: Total = productMonthTotal(rows, month, productId, "grossRevenue");
    const taxes: Total = productMonthTotal(rows, month, productId, "revenueTaxes");
    if (gross.count > 0 && taxes.count > 0 && !gross.sum.isZero()) {
      rates.push({ month: month, rate: taxes.sum.dividedBy(gross.sum), cells: taxes.cells.concat(gross.cells) });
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
    const reported: Total = productMonthTotal(rows, month, productId, "grossRevenue");
    if (reported.count === 0 || reported.sum.isZero()) {
      continue;
    }
    const difference: Decimal = reported.sum.minus(value);
    const share: Decimal = difference.dividedBy(reported.sum);
    months.push({ month: month, replayed: value, reported: reported.sum, difference: difference, share: share, matches: share.abs().lessThanOrEqualTo(MATCH_SHARE) });
  }
  months.sort((a: ReplayMonth, b: ReplayMonth): number => a.month.localeCompare(b.month));
  return months;
}

// ---------- Helpers ----------

interface Total {
  sum: Decimal;
  count: number;
  cells: string[];
}

// A product's fixed costs a month: the total over the months that have any.
// A product's own fixed-cost lines add rows to the same month, so the
// divisor is the number of months, not the number of rows (as in the pro
// forma's fixedCostsPerMonth).
function fixedPerMonth(rows: StatementRow[], fixed: Total): Derived | null {
  const months: Set<string> = new Set<string>();
  for (const row of rows) {
    if (row.line === "fixedCosts") {
      months.add(row.month);
    }
  }
  if (months.size === 0) {
    return null;
  }
  return { value: fixed.sum.dividedBy(decimalFromInteger(months.size)), months: months.size, cells: fixed.cells };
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

// A product's line of one type in one month: its standard line plus the
// product's own lines of that type.
function productMonthTotal(rows: StatementRow[], month: string, productId: string, line: ProductLine): Total {
  const own: StatementRow[] = rows.filter((row: StatementRow): boolean => row.month === month && row.productId === productId);
  return totalOf(own, line);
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
