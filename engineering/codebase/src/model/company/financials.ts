import { decimalFromInteger, ONE, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { BALANCE_LINES, CASH_FLOW_LINES, INCOME_LINES, PRODUCT_LINES } from "./statements.ts";
import type { BalanceLine, CompanyLine, ProductLine, StatementRow } from "./statements.ts";

// The company's three financial statements, month by month, with every
// subtotal (PRD 02, R10, R11). Pure (core principle 1): the same uploaded
// figures always give the same statements. The pro forma (pro-forma.ts)
// builds its projected months with the same functions, so actual and
// projected months add up the same way.

// ---------- Lines ----------

// The income statement, top to bottom. Since 2026-12-04 (founder, "4B") a
// feature's money sits inside its product's lines: its revenue in a
// revenue line, its costs in a cost line. "featureNetRevenue" and
// "featureCosts" are memo lines, "of which from features", and
// "productNetRevenue" is the products' net revenue before them (all three
// zero, or equal to net revenue, in actual months).
export type IncomeStatementLine =
  | "grossRevenue"
  | "revenueTaxes"
  | "productNetRevenue"
  | "featureNetRevenue"
  | "netRevenue"
  | "costToServe"
  | "grossProfit"
  | "acquisitionCost"
  | "fixedCosts"
  | "featureCosts"
  | "operatingExpenses"
  | "ebitda"
  | "depreciation"
  | "operatingProfit"
  | "incomeTax"
  | "netIncome";

export type BalanceSheetLine = BalanceLine | "totalAssets" | "totalLiabilities" | "totalEquity" | "liabilitiesAndEquity";

// The cash flow statement (indirect method): from net income to the change
// in cash. "capexOutflow" is capex with its cash sign (negative).
export type CashFlowStatementLine =
  | "netIncome"
  | "depreciation"
  | "workingCapitalChange"
  | "operatingCashFlow"
  | "capexOutflow"
  | "investingCashFlow"
  | "equityRaised"
  | "financingCashFlow"
  | "netCashChange"
  | "cashAtMonthEnd";

export type FinancialLine = IncomeStatementLine | BalanceSheetLine | CashFlowStatementLine | "capex";

// A product's own lines: the uploaded ones, its net revenue, and its
// contribution (net revenue less its own costs, fixed costs included).
export type ProductFinancialLine = ProductLine | "netRevenue" | "contribution";

export type CompanyValues = Partial<Record<FinancialLine, Decimal>>;
export type ProductValues = Partial<Record<ProductFinancialLine, Decimal>>;

// One of the product's own P&L lines (founder, 2026-12-04), inside its
// type: its value is already part of `lines[category]`.
export interface LineDetail {
  lineId: string;
  category: ProductLine;
  value: Decimal;
}

export interface ProductFinancials {
  productId: string;
  lines: ProductValues;
  details: LineDetail[];
}

// Where a feature's money lands on its product's P&L (founder,
// 2026-12-04, "4B"): a type, and one of the product's own lines of that
// type, or null for the standard line.
export interface LineTarget {
  category: ProductLine;
  lineId: string | null;
}

// What one feature adds to a projected month (pro forma, R12): net revenue
// and costs, from its case, and where they land. Its net revenue is
// grossed up at its product's tax rate on revenue, so the product's gross
// revenue and taxes both carry it.
export interface FeatureEffect {
  featureId: string;
  productId: string;
  netRevenue: Decimal;
  grossRevenue: Decimal;
  revenueTaxes: Decimal;
  costs: Decimal;
  revenueLine: LineTarget;
  costLine: LineTarget;
}

export interface FinancialMonth {
  month: string;
  // True for the pro forma's months, false for the uploaded ones.
  projected: boolean;
  company: CompanyValues;
  products: ProductFinancials[];
  features: FeatureEffect[];
  // Where each uploaded figure came from: "line" for a company line,
  // "productId|line" for a product's (R4). Empty for projected months.
  cells: Record<string, string[]>;
}

// Balance sheet lines are positions at month end: a period shows its last
// month's. Every other line is a flow: a period adds its months up.
const STOCK_LINES: FinancialLine[] = (BALANCE_LINES as FinancialLine[]).concat(["totalAssets", "totalLiabilities", "totalEquity", "liabilitiesAndEquity"]);

export function isStockLine(line: FinancialLine): boolean {
  return STOCK_LINES.includes(line);
}

// ---------- One month ----------

// The figures a month starts from, before any subtotal.
export interface MonthInputs {
  month: string;
  projected: boolean;
  // `lines` are the type totals, the product's own lines included;
  // `details` break those own lines out.
  products: { productId: string; lines: Partial<Record<ProductLine, Decimal>>; details: LineDetail[] }[];
  company: Partial<Record<CompanyLine, Decimal>>;
  features: FeatureEffect[];
  cells: Record<string, string[]>;
}

// Adds every subtotal: the income statement always; the balance sheet when
// all its lines are there; the cash flow when working capital and capex are.
export function buildMonth(inputs: MonthInputs): FinancialMonth {
  const products: ProductFinancials[] = [];
  const company: CompanyValues = {};
  for (const product of inputs.products) {
    const lines: ProductValues = productLines(product.lines);
    products.push({ productId: product.productId, lines: lines, details: product.details });
    for (const line of PRODUCT_LINES) {
      company[line] = (company[line] ?? ZERO).plus(lines[line] ?? ZERO);
    }
  }
  addIncomeStatement(company, inputs.company, inputs.features);
  addBalanceSheet(company, inputs.company);
  addCashFlow(company, inputs.company);
  return { month: inputs.month, projected: inputs.projected, company: company, products: products, features: inputs.features, cells: inputs.cells };
}

function productLines(given: Partial<Record<ProductLine, Decimal>>): ProductValues {
  const lines: ProductValues = {};
  for (const line of PRODUCT_LINES) {
    lines[line] = given[line] ?? ZERO;
  }
  const netRevenue: Decimal = (lines.grossRevenue ?? ZERO).minus(lines.revenueTaxes ?? ZERO);
  lines.netRevenue = netRevenue;
  lines.contribution = netRevenue
    .minus(lines.costToServe ?? ZERO)
    .minus(lines.acquisitionCost ?? ZERO)
    .minus(lines.fixedCosts ?? ZERO);
  return lines;
}

function addIncomeStatement(company: CompanyValues, given: Partial<Record<CompanyLine, Decimal>>, features: FeatureEffect[]): void {
  let featureNetRevenue: Decimal = ZERO;
  let featureCosts: Decimal = ZERO;
  for (const feature of features) {
    featureNetRevenue = featureNetRevenue.plus(feature.netRevenue);
    featureCosts = featureCosts.plus(feature.costs);
  }
  // The features' money is already in the products' lines (pro-forma.ts
  // puts it there); here it's only counted, "of which from features".
  const gross: Decimal = company.grossRevenue ?? ZERO;
  const netRevenue: Decimal = gross.minus(company.revenueTaxes ?? ZERO);
  const productNetRevenue: Decimal = netRevenue.minus(featureNetRevenue);
  const grossProfit: Decimal = netRevenue.minus(company.costToServe ?? ZERO);
  const operatingExpenses: Decimal = (company.acquisitionCost ?? ZERO).plus(company.fixedCosts ?? ZERO);
  const ebitda: Decimal = grossProfit.minus(operatingExpenses);
  const depreciation: Decimal = given.depreciation ?? ZERO;
  const operatingProfit: Decimal = ebitda.minus(depreciation);
  const incomeTax: Decimal = given.incomeTax ?? ZERO;
  company.productNetRevenue = productNetRevenue;
  company.featureNetRevenue = featureNetRevenue;
  company.netRevenue = netRevenue;
  company.grossProfit = grossProfit;
  company.featureCosts = featureCosts;
  company.operatingExpenses = operatingExpenses;
  company.ebitda = ebitda;
  company.depreciation = depreciation;
  company.operatingProfit = operatingProfit;
  company.incomeTax = incomeTax;
  company.netIncome = operatingProfit.minus(incomeTax);
}

function addBalanceSheet(company: CompanyValues, given: Partial<Record<CompanyLine, Decimal>>): void {
  if (given.cashAtMonthEnd !== undefined) {
    company.cashAtMonthEnd = given.cashAtMonthEnd;
  }
  for (const line of BALANCE_LINES) {
    if (given[line] === undefined) {
      return;
    }
  }
  for (const line of BALANCE_LINES) {
    const value: Decimal | undefined = given[line];
    if (value !== undefined) {
      company[line] = value;
    }
  }
  const totalAssets: Decimal = sumOf(given, ["cashAtMonthEnd", "customerFunds", "receivables", "fixedAssets"]);
  const totalLiabilities: Decimal = sumOf(given, ["customerBalances", "payables"]);
  const totalEquity: Decimal = sumOf(given, ["shareCapital", "retainedEarnings"]);
  company.totalAssets = totalAssets;
  company.totalLiabilities = totalLiabilities;
  company.totalEquity = totalEquity;
  company.liabilitiesAndEquity = totalLiabilities.plus(totalEquity);
}

function addCashFlow(company: CompanyValues, given: Partial<Record<CompanyLine, Decimal>>): void {
  const workingCapital: Decimal | undefined = given.workingCapitalChange;
  const capex: Decimal | undefined = given.capex;
  if (workingCapital === undefined || capex === undefined) {
    return;
  }
  const operating: Decimal = (company.netIncome ?? ZERO).plus(company.depreciation ?? ZERO).plus(workingCapital);
  const equityRaised: Decimal = given.equityRaised ?? ZERO;
  company.workingCapitalChange = workingCapital;
  company.operatingCashFlow = operating;
  company.capex = capex;
  company.capexOutflow = capex.negated();
  company.investingCashFlow = capex.negated();
  company.equityRaised = equityRaised;
  company.financingCashFlow = equityRaised;
  company.netCashChange = operating.minus(capex).plus(equityRaised);
}

function sumOf(values: Partial<Record<CompanyLine, Decimal>>, lines: CompanyLine[]): Decimal {
  let sum: Decimal = ZERO;
  for (const line of lines) {
    sum = sum.plus(values[line] ?? ZERO);
  }
  return sum;
}

// ---------- From the uploaded file ----------

// The uploaded statements as months, oldest first.
export function monthsFromStatements(rows: StatementRow[], productIds: string[]): FinancialMonth[] {
  const months: string[] = [];
  for (const row of rows) {
    if (!months.includes(row.month)) {
      months.push(row.month);
    }
  }
  months.sort();
  const result: FinancialMonth[] = [];
  for (const month of months) {
    result.push(buildMonth(inputsOfMonth(rows, productIds, month)));
  }
  return result;
}

function inputsOfMonth(rows: StatementRow[], productIds: string[], month: string): MonthInputs {
  const products: MonthInputs["products"] = productIds.map((productId: string): MonthInputs["products"][number] => ({ productId: productId, lines: {}, details: [] }));
  const company: Partial<Record<CompanyLine, Decimal>> = {};
  const cells: Record<string, string[]> = {};
  const companyLines: CompanyLine[] = (INCOME_LINES as CompanyLine[]).concat(BALANCE_LINES, CASH_FLOW_LINES);
  for (const row of rows) {
    if (row.month !== month) {
      continue;
    }
    if (row.productId === null) {
      const line: CompanyLine | undefined = companyLines.find((item: CompanyLine): boolean => item === row.line);
      if (line !== undefined) {
        company[line] = row.value;
        cells[line] = [row.cell];
      }
      continue;
    }
    const product: MonthInputs["products"][number] | undefined = products.find((item: MonthInputs["products"][number]): boolean => item.productId === row.productId);
    const line: ProductLine | undefined = PRODUCT_LINES.find((item: ProductLine): boolean => item === row.line);
    if (product !== undefined && line !== undefined) {
      // A type adds up its standard line and the product's own lines.
      product.lines[line] = (product.lines[line] ?? ZERO).plus(row.value);
      appendCell(cells, `${row.productId}|${line}`, row.cell);
      if (row.lineId !== null) {
        addDetail(product.details, row.lineId, line, row.value);
        appendCell(cells, `${row.productId}|line:${row.lineId}`, row.cell);
      }
    }
  }
  return { month: month, projected: false, products: products, company: company, features: [], cells: cells };
}

function appendCell(cells: Record<string, string[]>, key: string, cell: string): void {
  const list: string[] = cells[key] ?? [];
  list.push(cell);
  cells[key] = list;
}

// Adds a value to a product's own line, creating it the first time.
export function addDetail(details: LineDetail[], lineId: string, category: ProductLine, value: Decimal): void {
  const existing: LineDetail | undefined = details.find((item: LineDetail): boolean => item.lineId === lineId);
  if (existing === undefined) {
    details.push({ lineId: lineId, category: category, value: value });
    return;
  }
  existing.value = existing.value.plus(value);
}

// ---------- Periods ----------

// Months one by one, calendar quarters, the last twelve months (LTM) in
// blocks of 12 counted back from the latest month, or calendar years.
export type PeriodKind = "month" | "quarter" | "ltm" | "year";

export const PERIOD_KINDS: PeriodKind[] = ["month", "quarter", "ltm", "year"];

export interface Period {
  kind: PeriodKind;
  months: string[];
  // How many months a full period of this kind has; a period with fewer
  // (the file starts or ends mid-year) is shown as partial.
  fullLength: number;
}

export function periodsOf(months: string[], kind: PeriodKind): Period[] {
  if (kind === "month") {
    return months.map((month: string): Period => ({ kind: kind, months: [month], fullLength: 1 }));
  }
  if (kind === "ltm") {
    return twelveMonthBlocks(months);
  }
  const groups: Period[] = [];
  for (const month of months) {
    const key: string = kind === "year" ? month.slice(0, 4) : quarterOf(month);
    const last: Period | undefined = groups[groups.length - 1];
    const lastMonth: string | undefined = last?.months[0];
    const lastKey: string | null = lastMonth === undefined ? null : kind === "year" ? lastMonth.slice(0, 4) : quarterOf(lastMonth);
    if (last !== undefined && lastKey === key) {
      last.months.push(month);
    } else {
      groups.push({ kind: kind, months: [month], fullLength: kind === "year" ? 12 : 3 });
    }
  }
  return groups;
}

// Blocks of 12 months ending with the latest one, oldest first. Months
// before the earliest full block are left out; with fewer than 12 months
// in all, one partial block.
function twelveMonthBlocks(months: string[]): Period[] {
  const blocks: Period[] = [];
  let end: number = months.length;
  while (end >= 12) {
    blocks.unshift({ kind: "ltm", months: months.slice(end - 12, end), fullLength: 12 });
    end -= 12;
  }
  if (blocks.length === 0 && months.length > 0) {
    blocks.push({ kind: "ltm", months: months.slice(), fullLength: 12 });
  }
  return blocks;
}

// "2026-05" → "2026-Q2".
export function quarterOf(month: string): string {
  const number: number = Number(month.slice(5, 7));
  return `${month.slice(0, 4)}-Q${Math.floor((number - 1) / 3) + 1}`;
}

export interface FinancialPeriod {
  period: Period;
  // True when any of its months is projected.
  projected: boolean;
  company: CompanyValues;
  products: ProductFinancials[];
  features: FeatureEffect[];
  cells: Record<string, string[]>;
}

// A period's statements: flows added up, positions at its last month. A
// flow missing in any of its months stays empty rather than undercounted.
export function aggregatePeriod(months: FinancialMonth[], period: Period): FinancialPeriod {
  const inPeriod: FinancialMonth[] = months.filter((month: FinancialMonth): boolean => period.months.includes(month.month));
  const last: FinancialMonth | undefined = inPeriod[inPeriod.length - 1];
  const company: CompanyValues = {};
  const lines: FinancialLine[] = linesIn(inPeriod);
  for (const line of lines) {
    if (isStockLine(line)) {
      const value: Decimal | undefined = last?.company[line];
      if (value !== undefined) {
        company[line] = value;
      }
      continue;
    }
    const total: Decimal | null = sumAcross(inPeriod, line);
    if (total !== null) {
      company[line] = total;
    }
  }
  return {
    period: period,
    projected: inPeriod.some((month: FinancialMonth): boolean => month.projected),
    company: company,
    products: productTotals(inPeriod),
    features: featureTotals(inPeriod),
    cells: cellsOf(inPeriod),
  };
}

function linesIn(months: FinancialMonth[]): FinancialLine[] {
  const lines: FinancialLine[] = [];
  for (const month of months) {
    for (const key of Object.keys(month.company)) {
      const line: FinancialLine = key as FinancialLine;
      if (!lines.includes(line)) {
        lines.push(line);
      }
    }
  }
  return lines;
}

function sumAcross(months: FinancialMonth[], line: FinancialLine): Decimal | null {
  let total: Decimal = ZERO;
  for (const month of months) {
    const value: Decimal | undefined = month.company[line];
    if (value === undefined) {
      return null;
    }
    total = total.plus(value);
  }
  return total;
}

function productTotals(months: FinancialMonth[]): ProductFinancials[] {
  const totals: ProductFinancials[] = [];
  for (const month of months) {
    for (const product of month.products) {
      let total: ProductFinancials | undefined = totals.find((item: ProductFinancials): boolean => item.productId === product.productId);
      if (total === undefined) {
        total = { productId: product.productId, lines: {}, details: [] };
        totals.push(total);
      }
      for (const key of Object.keys(product.lines)) {
        const line: ProductFinancialLine = key as ProductFinancialLine;
        total.lines[line] = (total.lines[line] ?? ZERO).plus(product.lines[line] ?? ZERO);
      }
      for (const detail of product.details) {
        addDetail(total.details, detail.lineId, detail.category, detail.value);
      }
    }
  }
  return totals;
}

function featureTotals(months: FinancialMonth[]): FeatureEffect[] {
  const totals: FeatureEffect[] = [];
  for (const month of months) {
    for (const feature of month.features) {
      const total: FeatureEffect | undefined = totals.find((item: FeatureEffect): boolean => item.featureId === feature.featureId);
      if (total === undefined) {
        totals.push({
          featureId: feature.featureId,
          productId: feature.productId,
          netRevenue: feature.netRevenue,
          grossRevenue: feature.grossRevenue,
          revenueTaxes: feature.revenueTaxes,
          costs: feature.costs,
          revenueLine: feature.revenueLine,
          costLine: feature.costLine,
        });
      } else {
        total.netRevenue = total.netRevenue.plus(feature.netRevenue);
        total.grossRevenue = total.grossRevenue.plus(feature.grossRevenue);
        total.revenueTaxes = total.revenueTaxes.plus(feature.revenueTaxes);
        total.costs = total.costs.plus(feature.costs);
      }
    }
  }
  return totals;
}

function cellsOf(months: FinancialMonth[]): Record<string, string[]> {
  const cells: Record<string, string[]> = {};
  for (const month of months) {
    for (const [key, list] of Object.entries(month.cells)) {
      const existing: string[] = cells[key] ?? [];
      for (const cell of list) {
        existing.push(cell);
      }
      cells[key] = existing;
    }
  }
  return cells;
}

// ---------- Cash burn and runway (R11) ----------

// The burn averages over the last 3 months: one month is too noisy.
export const BURN_MONTHS: number = 3;
// How far the runway's projection looks: 5 years.
export const PROJECTION_LIMIT: number = 60;

export interface BurnMonth {
  month: string;
  cash: Decimal;
  // Net burn: cash the business used, before any equity raised:
  // −(operating + investing cash flow). Negative when it made cash.
  netBurn: Decimal | null;
  // Gross burn: every cash cost and capex, before revenue.
  grossBurn: Decimal | null;
  // The bridge from net income to net burn (cash flow statement).
  netIncome: Decimal | null;
  depreciation: Decimal | null;
  workingCapitalChange: Decimal | null;
  capexOutflow: Decimal | null;
  equityRaised: Decimal | null;
}

export interface BurnAnalysis {
  cash: Decimal | null;
  asOf: string | null;
  // "cash-flow": burn from the cash flow statement; "cash-change": the file
  // has no cash flow statement, so burn is the fall in cash.
  method: "cash-flow" | "cash-change";
  netBurnPerMonth: Decimal | null;
  grossBurnPerMonth: Decimal | null;
  // cash ÷ net burn; null when the company isn't burning.
  runwayMonths: Decimal | null;
  // The months the averages read.
  burnFrom: string | null;
  burnTo: string | null;
  months: BurnMonth[];
  // Cash going forward at the same net burn until it runs out.
  projection: { month: string; cash: Decimal }[];
  lastMonthWithCash: string | null;
}

export function burnAnalysis(months: FinancialMonth[]): BurnAnalysis {
  const burnMonths: BurnMonth[] = [];
  let previousCash: Decimal | undefined = undefined;
  let method: BurnAnalysis["method"] = "cash-flow";
  for (const month of months) {
    const cash: Decimal | undefined = month.company.cashAtMonthEnd;
    if (cash === undefined) {
      continue;
    }
    const burn: BurnMonth = burnMonthOf(month, cash, previousCash);
    if (month.company.netCashChange === undefined) {
      method = "cash-change";
    }
    burnMonths.push(burn);
    previousCash = cash;
  }
  return summarizeBurn(burnMonths, method);
}

function burnMonthOf(month: FinancialMonth, cash: Decimal, previousCash: Decimal | undefined): BurnMonth {
  const company: CompanyValues = month.company;
  const operating: Decimal | undefined = company.operatingCashFlow;
  const investing: Decimal | undefined = company.investingCashFlow;
  let netBurn: Decimal | null = null;
  if (operating !== undefined && investing !== undefined) {
    netBurn = operating.plus(investing).negated();
  } else if (previousCash !== undefined) {
    netBurn = previousCash.minus(cash);
  }
  return {
    month: month.month,
    cash: cash,
    netBurn: netBurn,
    grossBurn: grossBurnOf(company),
    netIncome: company.netIncome ?? null,
    depreciation: company.depreciation ?? null,
    workingCapitalChange: company.workingCapitalChange ?? null,
    capexOutflow: company.capexOutflow ?? null,
    equityRaised: company.equityRaised ?? null,
  };
}

// Taxes on revenue, cost to serve, acquisition, fixed costs (the features'
// costs are inside them), tax on profit and capex: everything paid out,
// before revenue.
// Depreciation is left out: it isn't cash.
function grossBurnOf(company: CompanyValues): Decimal | null {
  if (company.capex === undefined) {
    return null;
  }
  const lines: FinancialLine[] = ["revenueTaxes", "costToServe", "acquisitionCost", "fixedCosts", "incomeTax", "capex"];
  let total: Decimal = ZERO;
  for (const line of lines) {
    total = total.plus(company[line] ?? ZERO);
  }
  return total;
}

function summarizeBurn(months: BurnMonth[], method: BurnAnalysis["method"]): BurnAnalysis {
  const latest: BurnMonth | undefined = months[months.length - 1];
  const empty: BurnAnalysis = {
    cash: latest?.cash ?? null,
    asOf: latest?.month ?? null,
    method: method,
    netBurnPerMonth: null,
    grossBurnPerMonth: null,
    runwayMonths: null,
    burnFrom: null,
    burnTo: null,
    months: months,
    projection: [],
    lastMonthWithCash: null,
  };
  const recent: BurnMonth[] = months.slice(Math.max(0, months.length - BURN_MONTHS));
  const netBurn: Decimal | null = averageOf(recent.map((month: BurnMonth): Decimal | null => month.netBurn));
  if (latest === undefined || recent.length < BURN_MONTHS || netBurn === null) {
    return empty;
  }
  const withAverages: BurnAnalysis = {
    ...empty,
    netBurnPerMonth: netBurn,
    grossBurnPerMonth: averageOf(recent.map((month: BurnMonth): Decimal | null => month.grossBurn)),
    burnFrom: recent[0]?.month ?? null,
    burnTo: latest.month,
  };
  if (netBurn.lessThanOrEqualTo(ZERO)) {
    return withAverages;
  }
  const projection: { month: string; cash: Decimal }[] = [];
  let cash: Decimal = latest.cash;
  let month: string = latest.month;
  let lastMonthWithCash: string = latest.month;
  for (let step: number = 0; step < PROJECTION_LIMIT && cash.greaterThan(ZERO); step++) {
    month = nextMonth(month);
    cash = cash.minus(netBurn);
    projection.push({ month: month, cash: cash.greaterThan(ZERO) ? cash : ZERO });
    if (cash.greaterThan(ZERO)) {
      lastMonthWithCash = month;
    }
  }
  return { ...withAverages, runwayMonths: latest.cash.dividedBy(netBurn), projection: projection, lastMonthWithCash: lastMonthWithCash };
}

// The average of the values, or null when any is missing.
function averageOf(values: (Decimal | null)[]): Decimal | null {
  if (values.length === 0) {
    return null;
  }
  let total: Decimal = ZERO;
  for (const value of values) {
    if (value === null) {
      return null;
    }
    total = total.plus(value);
  }
  return total.dividedBy(decimalFromInteger(values.length));
}

// ---------- Financial highlights (the overview) ----------

export type HighlightKey =
  | "netRevenue"
  | "revenueGrowth"
  | "grossMargin"
  | "ebitda"
  | "ebitdaMargin"
  | "netIncome"
  | "netMargin"
  | "costToIncome"
  | "cash"
  | "netBurn"
  | "runwayMonths";

export const HIGHLIGHT_KEYS: HighlightKey[] = ["netRevenue", "revenueGrowth", "grossMargin", "ebitda", "ebitdaMargin", "netIncome", "netMargin", "costToIncome", "cash", "netBurn", "runwayMonths"];

export interface HighlightColumn {
  period: Period;
  values: Partial<Record<HighlightKey, Decimal>>;
}

export interface ProductMix {
  productId: string;
  netRevenue: Decimal;
  // Its share of the products' net revenue in the latest LTM.
  share: Decimal;
  // Against the LTM before; null without one.
  growth: Decimal | null;
}

export interface Highlights {
  // The latest two LTM blocks, oldest first.
  columns: HighlightColumn[];
  // Net revenue by calendar quarter (full quarters only), oldest first.
  quarters: { quarter: string; netRevenue: Decimal }[];
  mix: ProductMix[];
}

export function highlightsOf(months: FinancialMonth[]): Highlights {
  const blocks: Period[] = twelveMonthBlocks(months.map((month: FinancialMonth): string => month.month)).slice(-2);
  const columns: HighlightColumn[] = [];
  let previous: FinancialPeriod | null = null;
  for (const block of blocks) {
    const period: FinancialPeriod = aggregatePeriod(months, block);
    columns.push({ period: block, values: highlightValues(period, previous, months) });
    previous = period;
  }
  return { columns: columns, quarters: fullQuarters(months), mix: productMix(months, blocks) };
}

function highlightValues(period: FinancialPeriod, previous: FinancialPeriod | null, months: FinancialMonth[]): Partial<Record<HighlightKey, Decimal>> {
  const company: CompanyValues = period.company;
  const values: Partial<Record<HighlightKey, Decimal>> = {};
  const netRevenue: Decimal = company.netRevenue ?? ZERO;
  values.netRevenue = netRevenue;
  const previousRevenue: Decimal | undefined = previous?.company.netRevenue;
  if (previousRevenue !== undefined && !previousRevenue.isZero()) {
    values.revenueGrowth = netRevenue.dividedBy(previousRevenue).minus(ONE);
  }
  values.ebitda = company.ebitda ?? ZERO;
  values.netIncome = company.netIncome ?? ZERO;
  if (!netRevenue.isZero()) {
    values.grossMargin = (company.grossProfit ?? ZERO).dividedBy(netRevenue);
    values.ebitdaMargin = (company.ebitda ?? ZERO).dividedBy(netRevenue);
    values.netMargin = (company.netIncome ?? ZERO).dividedBy(netRevenue);
    const costs: Decimal = (company.costToServe ?? ZERO).plus(company.operatingExpenses ?? ZERO).plus(company.depreciation ?? ZERO);
    values.costToIncome = costs.dividedBy(netRevenue);
  }
  const burn: BurnAnalysis = burnAnalysis(months.filter((month: FinancialMonth): boolean => period.period.months.includes(month.month)));
  if (burn.cash !== null) {
    values.cash = burn.cash;
  }
  if (burn.netBurnPerMonth !== null) {
    values.netBurn = burn.netBurnPerMonth;
  }
  if (burn.runwayMonths !== null) {
    values.runwayMonths = burn.runwayMonths;
  }
  return values;
}

function fullQuarters(months: FinancialMonth[]): { quarter: string; netRevenue: Decimal }[] {
  const quarters: { quarter: string; netRevenue: Decimal }[] = [];
  for (const period of periodsOf(months.map((month: FinancialMonth): string => month.month), "quarter")) {
    if (period.months.length < period.fullLength) {
      continue;
    }
    const first: string = period.months[0] ?? "";
    quarters.push({ quarter: quarterOf(first), netRevenue: aggregatePeriod(months, period).company.netRevenue ?? ZERO });
  }
  return quarters;
}

function productMix(months: FinancialMonth[], blocks: Period[]): ProductMix[] {
  const latestBlock: Period | undefined = blocks[blocks.length - 1];
  if (latestBlock === undefined) {
    return [];
  }
  const latest: FinancialPeriod = aggregatePeriod(months, latestBlock);
  const earlierBlock: Period | undefined = blocks.length > 1 ? blocks[0] : undefined;
  const earlier: FinancialPeriod | null = earlierBlock === undefined ? null : aggregatePeriod(months, earlierBlock);
  const total: Decimal = latest.company.productNetRevenue ?? ZERO;
  const mix: ProductMix[] = [];
  for (const product of latest.products) {
    const netRevenue: Decimal = product.lines.netRevenue ?? ZERO;
    const before: Decimal | undefined = earlier?.products.find((item: ProductFinancials): boolean => item.productId === product.productId)?.lines.netRevenue;
    mix.push({
      productId: product.productId,
      netRevenue: netRevenue,
      share: total.isZero() ? ZERO : netRevenue.dividedBy(total),
      growth: before === undefined || before.isZero() ? null : netRevenue.dividedBy(before).minus(ONE),
    });
  }
  return mix;
}

// ---------- Helpers ----------

// "2026-12" → "2027-01".
export function nextMonth(month: string): string {
  const year: number = Number(month.slice(0, 4));
  const number: number = Number(month.slice(5, 7));
  if (number === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(number + 1).padStart(2, "0")}`;
}
