import { decimalFromInteger, ONE, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { addDetail, buildMonth, nextMonth } from "./financials.ts";
import type { CompanyValues, FeatureEffect, FinancialLine, FinancialMonth, FinancialPeriod, LineDetail, LineTarget, MonthInputs, Period, ProductFinancialLine } from "./financials.ts";
import type { BalanceLine, CompanyLine, Derived, ProductLine } from "./statements.ts";
import { BALANCE_LINES } from "./statements.ts";

// The pro forma (PRD 02, R12): the company's statements projected forward,
// with or without the features' cases on top. Pure (core principle 1).
//
// The method is the usual "percent of revenue" pro forma (decision log,
// 2026-12-03): revenue is the anchor, and every other line follows it at
// the ratio the company's own last twelve months show.
// - Revenue: each product grows at its own monthly rate, the one that
//   compounds its prior twelve months into its last twelve.
// - Taxes on revenue, cost to serve and acquisition: the same share of
//   gross revenue as over the last twelve months.
// - Fixed costs: the last twelve months' average month, held flat (the
//   same figure the signed profile gives the cases).
// - Depreciation and capex: their share of net revenue.
// - Working capital: receivables, payables and the customers' balances
//   (with the funds that safeguard them) keep their ratio to the latest
//   month's revenue or cash costs; the change is the cash it takes.
// - Tax on profit: the effective rate on operating profit, nothing in a
//   loss month (no carry-forward: a simplification). A company that made
//   no profit in the window has no effective rate: the standard rate the
//   cases use takes its place, so projected profits are still taxed.
// - The balance sheet rolls forward (fixed assets + capex − depreciation;
//   retained earnings + net income; cash + the month's net cash flow), so
//   it balances every month by construction. No equity is raised.
// - A product's own P&L lines (founder, 2026-12-04) keep their share of
//   their type over the last twelve months: if "Interchange revenue" was
//   40% of the product's revenue, it's 40% of the projected revenue. A
//   line with no history yet projects at zero.
// A feature adds its case's net revenue and costs on its product's lines
// (founder, 2026-12-04, "4B"): the revenue on the revenue line it lands on,
// grossed up at the product's tax rate on revenue (so taxes carry their
// part), the costs on the cost line it lands on. EBITDA, net income and
// cash come out the same as with the features apart; only where the money
// shows changes. Month 1 of its case is month 1 of its case
// being the pro forma's first month. Its revenue takes no working capital.

export interface ProductDrivers {
  productId: string;
  // False when the product had no gross revenue in the window: its
  // revenueTaxRate is then a placeholder 0%, not a rate to use.
  hasRevenue: boolean;
  monthlyGrowth: Derived;
  // The same growth over a year: (1 + monthly)^12 − 1.
  annualGrowth: Decimal;
  revenueTaxRate: Derived;
  costToServeShare: Derived;
  acquisitionShare: Derived;
  fixedCostsPerMonth: Derived;
  lineShares: LineShare[];
}

// One of the product's own lines: its share of its type's total.
export interface LineShare {
  lineId: string;
  category: ProductLine;
  share: Derived;
}

export interface CompanyDrivers {
  depreciationShare: Derived;
  capexShare: Derived;
  incomeTaxRate: Derived;
  // Where the rate came from: the window's own tax ÷ profit, or the
  // standard rate when the window had no profit to tax.
  incomeTaxRateSource: "statements" | "standard";
  // Months of the latest month's gross revenue (receivables, customer
  // balances, the funds held for them) or cash costs (payables).
  receivablesMonths: Derived | null;
  payablesMonths: Derived | null;
  customerBalancesMonths: Derived | null;
  customerFundsMonths: Derived | null;
}

export interface ProFormaDrivers {
  // The months the ratios read.
  fromMonth: string;
  toMonth: string;
  // How growth was read: the last twelve months against the twelve before,
  // or (with less history) the first month against the last.
  growthMethod: "ltm-over-prior" | "first-to-last";
  products: ProductDrivers[];
  company: CompanyDrivers;
}

export const DRIVER_MONTHS: number = 12;

// The ratios the projection uses, from the actual months (oldest first).
// Null without any month. standardIncomeTaxRate is the rate when the
// months show no profit to tax.
export function proFormaDrivers(actuals: FinancialMonth[], standardIncomeTaxRate: Decimal): ProFormaDrivers | null {
  const window: FinancialMonth[] = actuals.slice(Math.max(0, actuals.length - DRIVER_MONTHS));
  const prior: FinancialMonth[] = actuals.slice(Math.max(0, actuals.length - 2 * DRIVER_MONTHS), Math.max(0, actuals.length - DRIVER_MONTHS));
  const first: FinancialMonth | undefined = window[0];
  const latest: FinancialMonth | undefined = window[window.length - 1];
  if (first === undefined || latest === undefined) {
    return null;
  }
  const growthMethod: ProFormaDrivers["growthMethod"] = prior.length === DRIVER_MONTHS ? "ltm-over-prior" : "first-to-last";
  const products: ProductDrivers[] = latest.products.map((product: FinancialMonth["products"][number]): ProductDrivers => productDrivers(product.productId, window, prior, growthMethod));
  return { fromMonth: first.month, toMonth: latest.month, growthMethod: growthMethod, products: products, company: companyDrivers(window, latest, standardIncomeTaxRate) };
}

function productDrivers(productId: string, window: FinancialMonth[], prior: FinancialMonth[], method: ProFormaDrivers["growthMethod"]): ProductDrivers {
  const gross: Sum = productSum(window, productId, "grossRevenue");
  const count: Decimal = decimalFromInteger(window.length);
  const fixed: Sum = productSum(window, productId, "fixedCosts");
  const growth: Derived = growthOf(window, prior, productId, method);
  return {
    productId: productId,
    hasRevenue: !gross.value.isZero(),
    monthlyGrowth: growth,
    annualGrowth: ONE.plus(growth.value).pow(DRIVER_MONTHS).minus(ONE),
    revenueTaxRate: ratio(productSum(window, productId, "revenueTaxes"), gross, window.length),
    costToServeShare: ratio(productSum(window, productId, "costToServe"), gross, window.length),
    acquisitionShare: ratio(productSum(window, productId, "acquisitionCost"), gross, window.length),
    fixedCostsPerMonth: { value: fixed.value.dividedBy(count), months: window.length, cells: fixed.cells },
    lineShares: lineSharesOf(window, productId),
  };
}

// Each of the product's own lines over the window, against its type.
function lineSharesOf(window: FinancialMonth[], productId: string): LineShare[] {
  const shares: LineShare[] = [];
  for (const detail of detailsIn(window, productId)) {
    const part: Sum = detailSum(window, productId, detail.lineId);
    const whole: Sum = productSum(window, productId, detail.category);
    shares.push({ lineId: detail.lineId, category: detail.category, share: ratio(part, whole, window.length) });
  }
  return shares;
}

// The product's own lines that appear in any month, in first-seen order.
function detailsIn(months: FinancialMonth[], productId: string): LineDetail[] {
  const found: LineDetail[] = [];
  for (const month of months) {
    const product: FinancialMonth["products"][number] | undefined = month.products.find((item: FinancialMonth["products"][number]): boolean => item.productId === productId);
    for (const detail of product?.details ?? []) {
      if (!found.some((item: LineDetail): boolean => item.lineId === detail.lineId)) {
        found.push(detail);
      }
    }
  }
  return found;
}

function detailSum(months: FinancialMonth[], productId: string, lineId: string): Sum {
  let value: Decimal = ZERO;
  const cells: string[] = [];
  for (const month of months) {
    const product: FinancialMonth["products"][number] | undefined = month.products.find((item: FinancialMonth["products"][number]): boolean => item.productId === productId);
    const detail: LineDetail | undefined = product?.details.find((item: LineDetail): boolean => item.lineId === lineId);
    value = value.plus(detail?.value ?? ZERO);
    for (const cell of month.cells[`${productId}|line:${lineId}`] ?? []) {
      cells.push(cell);
    }
  }
  return { value: value, cells: cells };
}

// The monthly rate that compounds to the observed growth:
// (last twelve ÷ prior twelve)^(1/12) − 1, or (last ÷ first)^(1/(n − 1)) − 1.
function growthOf(window: FinancialMonth[], prior: FinancialMonth[], productId: string, method: ProFormaDrivers["growthMethod"]): Derived {
  if (method === "ltm-over-prior") {
    const recent: Sum = productSum(window, productId, "grossRevenue");
    const before: Sum = productSum(prior, productId, "grossRevenue");
    const cells: string[] = recent.cells.concat(before.cells);
    if (!before.value.greaterThan(ZERO) || !recent.value.greaterThan(ZERO)) {
      return { value: ZERO, months: window.length + prior.length, cells: cells };
    }
    return { value: compoundRate(recent.value.dividedBy(before.value), DRIVER_MONTHS), months: window.length + prior.length, cells: cells };
  }
  const first: FinancialMonth | undefined = window[0];
  const last: FinancialMonth | undefined = window[window.length - 1];
  if (first === undefined || last === undefined || window.length < 2) {
    return { value: ZERO, months: window.length, cells: [] };
  }
  const start: Sum = productSum([first], productId, "grossRevenue");
  const end: Sum = productSum([last], productId, "grossRevenue");
  const cells: string[] = start.cells.concat(end.cells);
  if (!start.value.greaterThan(ZERO) || !end.value.greaterThan(ZERO)) {
    return { value: ZERO, months: window.length, cells: cells };
  }
  return { value: compoundRate(end.value.dividedBy(start.value), window.length - 1), months: window.length, cells: cells };
}

function compoundRate(growth: Decimal, periods: number): Decimal {
  return growth.pow(ONE.dividedBy(decimalFromInteger(periods))).minus(ONE);
}

function companyDrivers(window: FinancialMonth[], latest: FinancialMonth, standardIncomeTaxRate: Decimal): CompanyDrivers {
  const netRevenue: Sum = companySum(window, "productNetRevenue");
  const latestGross: Decimal = latest.company.grossRevenue ?? ZERO;
  const ownTaxRate: Derived | null = taxRateOf(window);
  return {
    depreciationShare: ratio(companySum(window, "depreciation"), netRevenue, window.length),
    capexShare: ratio(companySum(window, "capex"), netRevenue, window.length),
    incomeTaxRate: ownTaxRate ?? { value: standardIncomeTaxRate, months: 0, cells: [] },
    incomeTaxRateSource: ownTaxRate === null ? "standard" : "statements",
    receivablesMonths: positionRatio(latest, "receivables", latestGross),
    payablesMonths: positionRatio(latest, "payables", cashCostsOf(latest.company)),
    customerBalancesMonths: positionRatio(latest, "customerBalances", latestGross),
    customerFundsMonths: positionRatio(latest, "customerFunds", latestGross),
  };
}

// Tax on profit ÷ operating profit over the window; null when there was no
// profit to tax.
function taxRateOf(window: FinancialMonth[]): Derived | null {
  const tax: Sum = companySum(window, "incomeTax");
  const profit: Sum = companySum(window, "operatingProfit");
  if (!profit.value.greaterThan(ZERO)) {
    return null;
  }
  return { value: tax.value.dividedBy(profit.value), months: window.length, cells: tax.cells };
}

function positionRatio(latest: FinancialMonth, line: CompanyLine & FinancialLine, base: Decimal): Derived | null {
  const value: Decimal | undefined = latest.company[line];
  if (value === undefined || !base.greaterThan(ZERO)) {
    return null;
  }
  return { value: value.dividedBy(base), months: 1, cells: latest.cells[line] ?? [] };
}

// What the products paid out in costs: taxes on revenue, cost to serve,
// acquisition and fixed costs. In a projected month these include the
// features' (4B); rollBalanceSheet takes them back out.
function cashCostsOf(company: CompanyValues): Decimal {
  const lines: FinancialLine[] = ["revenueTaxes", "costToServe", "acquisitionCost", "fixedCosts"];
  let total: Decimal = ZERO;
  for (const line of lines) {
    total = total.plus(company[line] ?? ZERO);
  }
  return total;
}

interface Sum {
  value: Decimal;
  cells: string[];
}

function productSum(months: FinancialMonth[], productId: string, line: ProductFinancialLine & ProductLine): Sum {
  let value: Decimal = ZERO;
  const cells: string[] = [];
  for (const month of months) {
    const product: FinancialMonth["products"][number] | undefined = month.products.find((item: FinancialMonth["products"][number]): boolean => item.productId === productId);
    value = value.plus(product?.lines[line] ?? ZERO);
    for (const cell of month.cells[`${productId}|${line}`] ?? []) {
      cells.push(cell);
    }
  }
  return { value: value, cells: cells };
}

function companySum(months: FinancialMonth[], line: FinancialLine): Sum {
  let value: Decimal = ZERO;
  const cells: string[] = [];
  for (const month of months) {
    value = value.plus(month.company[line] ?? ZERO);
    for (const cell of month.cells[line] ?? []) {
      cells.push(cell);
    }
  }
  return { value: value, cells: cells };
}

function ratio(part: Sum, whole: Sum, months: number): Derived {
  if (whole.value.isZero()) {
    return { value: ZERO, months: months, cells: part.cells };
  }
  return { value: part.value.dividedBy(whole.value), months: months, cells: part.cells.concat(whole.cells) };
}

// ---------- The projection ----------

// One feature's case, month by month from its month 1, and where its money
// lands on its product's P&L.
export interface FeatureLayer {
  featureId: string;
  productId: string;
  revenueLine: LineTarget;
  costLine: LineTarget;
  months: { netRevenue: Decimal; costs: Decimal }[];
  // The tax rate on revenue the case ran with: used to gross up a product
  // with no statements yet (a new product, PRD 08), where the company's
  // own rate for it doesn't exist. Null when the case didn't say.
  revenueTaxRate: Decimal | null;
}

export const PRO_FORMA_MONTHS: number = 36;

// The projected months that follow the actual ones. Empty without any
// actual month.
export function projectProForma(actuals: FinancialMonth[], drivers: ProFormaDrivers, layers: FeatureLayer[], horizonMonths: number): FinancialMonth[] {
  const latest: FinancialMonth | undefined = actuals[actuals.length - 1];
  if (latest === undefined) {
    return [];
  }
  const projected: FinancialMonth[] = [];
  let previous: FinancialMonth = latest;
  for (let step: number = 1; step <= horizonMonths; step++) {
    const month: FinancialMonth = projectMonth(previous, latest, drivers, featuresAt(layers, drivers, step), step);
    projected.push(month);
    previous = month;
  }
  return projected;
}

// The product's tax on revenue from the statements, or null when the
// statements can't give one (no such product, or no revenue in the
// window), so the case's own rate takes over.
export function statementsRevenueTaxRate(drivers: ProFormaDrivers, productId: string): Decimal | null {
  const product: ProductDrivers | undefined = drivers.products.find((item: ProductDrivers): boolean => item.productId === productId);
  if (product === undefined || !product.hasRevenue) {
    return null;
  }
  return product.revenueTaxRate.value;
}

function featuresAt(layers: FeatureLayer[], drivers: ProFormaDrivers, step: number): FeatureEffect[] {
  const effects: FeatureEffect[] = [];
  for (const layer of layers) {
    const month: { netRevenue: Decimal; costs: Decimal } | undefined = layer.months[step - 1];
    if (month === undefined) {
      continue;
    }
    const taxRate: Decimal = statementsRevenueTaxRate(drivers, layer.productId) ?? layer.revenueTaxRate ?? ZERO;
    const gross: Decimal = grossUp(month.netRevenue, taxRate);
    effects.push({
      featureId: layer.featureId,
      productId: layer.productId,
      netRevenue: month.netRevenue,
      grossRevenue: gross,
      revenueTaxes: gross.minus(month.netRevenue),
      costs: month.costs,
      revenueLine: layer.revenueLine,
      costLine: layer.costLine,
    });
  }
  return effects;
}

// The gross revenue that leaves `net` after taxes at `rate`:
// net ÷ (1 − rate). A rate of 100% or more can't be grossed up: the net
// figure stands.
export function grossUp(net: Decimal, rate: Decimal): Decimal {
  const kept: Decimal = ONE.minus(rate);
  if (!kept.greaterThan(ZERO)) {
    return net;
  }
  return net.dividedBy(kept);
}

// Everything a case costs before the tax on profit, in one month: its net
// revenue less its profit before tax. The case's model taxes profit at one
// rate, a loss getting a credit, so its net impact is its profit before
// tax × (1 − rate), and the profit before tax is net impact ÷ (1 − rate).
// This takes in what the case moves besides its own cost lines: the cost
// to serve and acquire the customers it adds, and, for a new product
// (PRD 08), its fixed costs. A rate of 100% or more leaves only the case's
// own cost lines (`ownCosts`), since the profit can't be recovered.
export function costsBeforeTax(netRevenue: Decimal, netImpact: Decimal, incomeTaxRate: Decimal, ownCosts: Decimal): Decimal {
  const kept: Decimal = ONE.minus(incomeTaxRate);
  if (!kept.greaterThan(ZERO)) {
    return ownCosts;
  }
  return netRevenue.minus(netImpact.dividedBy(kept));
}

// One month of a case on its product's lines (PRD 06, R4; the same rules
// as the pro forma): its net revenue grossed up at the tax rate on revenue,
// the taxes that leaves, and its costs before the tax on profit.
export interface CaseOnLines {
  grossRevenue: Decimal;
  revenueTaxes: Decimal;
  costs: Decimal;
}

export function caseOnLines(netRevenue: Decimal, netImpact: Decimal, ownCosts: Decimal, revenueTaxRate: Decimal, incomeTaxRate: Decimal | null): CaseOnLines {
  const grossRevenue: Decimal = grossUp(netRevenue, revenueTaxRate);
  const costs: Decimal = incomeTaxRate === null ? ownCosts : costsBeforeTax(netRevenue, netImpact, incomeTaxRate, ownCosts);
  return { grossRevenue: grossRevenue, revenueTaxes: grossRevenue.minus(netRevenue), costs: costs };
}

// Adds each feature's money to its product's lines, and to the own line it
// lands on. A product with no projected lines (one not sold yet, PRD 08)
// gets them from its features alone.
function landFeatures(products: MonthInputs["products"], features: FeatureEffect[]): void {
  for (const effect of features) {
    let product: MonthInputs["products"][number] | undefined = products.find((item: MonthInputs["products"][number]): boolean => item.productId === effect.productId);
    if (product === undefined) {
      product = { productId: effect.productId, lines: {}, details: [] };
      products.push(product);
    }
    addTo(product, effect.revenueLine, effect.grossRevenue);
    addTo(product, { category: "revenueTaxes", lineId: null }, effect.revenueTaxes);
    addTo(product, effect.costLine, effect.costs);
  }
}

function addTo(product: MonthInputs["products"][number], target: LineTarget, value: Decimal): void {
  product.lines[target.category] = (product.lines[target.category] ?? ZERO).plus(value);
  if (target.lineId !== null) {
    addDetail(product.details, target.lineId, target.category, value);
  }
}

function projectMonth(previous: FinancialMonth, latest: FinancialMonth, drivers: ProFormaDrivers, features: FeatureEffect[], step: number): FinancialMonth {
  const products: MonthInputs["products"] = [];
  let productNetRevenue: Decimal = ZERO;
  for (const driver of drivers.products) {
    const lastGross: Decimal = latest.products.find((item: FinancialMonth["products"][number]): boolean => item.productId === driver.productId)?.lines.grossRevenue ?? ZERO;
    const gross: Decimal = lastGross.times(ONE.plus(driver.monthlyGrowth.value).pow(step));
    const taxes: Decimal = gross.times(driver.revenueTaxRate.value);
    productNetRevenue = productNetRevenue.plus(gross.minus(taxes));
    const lines: Partial<Record<ProductLine, Decimal>> = {
      grossRevenue: gross,
      revenueTaxes: taxes,
      costToServe: gross.times(driver.costToServeShare.value),
      acquisitionCost: gross.times(driver.acquisitionShare.value),
      fixedCosts: driver.fixedCostsPerMonth.value,
    };
    products.push({ productId: driver.productId, lines: lines, details: projectedDetails(driver.lineShares, lines) });
  }
  // Depreciation and capex follow the products' own net revenue, before
  // the features (as before 4B).
  const company: Partial<Record<CompanyLine, Decimal>> = {
    depreciation: productNetRevenue.times(drivers.company.depreciationShare.value),
    capex: productNetRevenue.times(drivers.company.capexShare.value),
  };
  landFeatures(products, features);
  // A first pass gives the operating profit the tax is computed on.
  const beforeTax: FinancialMonth = buildMonth({ month: nextMonth(previous.month), projected: true, products: products, company: company, features: features, cells: {} });
  const operatingProfit: Decimal = beforeTax.company.operatingProfit ?? ZERO;
  company.incomeTax = operatingProfit.greaterThan(ZERO) ? operatingProfit.times(drivers.company.incomeTaxRate.value) : ZERO;
  rollBalanceSheet(company, previous, beforeTax.company, drivers, features);
  return buildMonth({ month: nextMonth(previous.month), projected: true, products: products, company: company, features: features, cells: {} });
}

// The product's own lines at their share of the projected type.
function projectedDetails(shares: LineShare[], lines: Partial<Record<ProductLine, Decimal>>): LineDetail[] {
  const details: LineDetail[] = [];
  for (const item of shares) {
    details.push({ lineId: item.lineId, category: item.category, value: (lines[item.category] ?? ZERO).times(item.share.value) });
  }
  return details;
}

// Fills the balance sheet and the cash flow's working capital and equity.
// With a full balance sheet last month, every position rolls forward;
// otherwise only cash does, from net income, depreciation and capex.
// A feature takes no working capital: its revenue and costs are taken back
// out of the bases the positions follow.
function rollBalanceSheet(company: Partial<Record<CompanyLine, Decimal>>, previous: FinancialMonth, month: CompanyValues, drivers: ProFormaDrivers, features: FeatureEffect[]): void {
  const depreciation: Decimal = company.depreciation ?? ZERO;
  const capex: Decimal = company.capex ?? ZERO;
  const netIncome: Decimal = (month.operatingProfit ?? ZERO).minus(company.incomeTax ?? ZERO);
  const previousCash: Decimal = previous.company.cashAtMonthEnd ?? ZERO;
  let featureGross: Decimal = ZERO;
  let featureCashCosts: Decimal = ZERO;
  for (const effect of features) {
    featureGross = featureGross.plus(effect.grossRevenue);
    featureCashCosts = featureCashCosts.plus(effect.revenueTaxes).plus(effect.costs);
  }
  const gross: Decimal = (month.grossRevenue ?? ZERO).minus(featureGross);
  const full: boolean = BALANCE_LINES.every((line: BalanceLine): boolean => previous.company[line] !== undefined);
  let workingCapital: Decimal = ZERO;
  if (full) {
    const receivables: Decimal = positionOf(drivers.company.receivablesMonths, gross, previous.company.receivables);
    const payables: Decimal = positionOf(drivers.company.payablesMonths, cashCostsOf(month).minus(featureCashCosts), previous.company.payables);
    const balances: Decimal = positionOf(drivers.company.customerBalancesMonths, gross, previous.company.customerBalances);
    const funds: Decimal = positionOf(drivers.company.customerFundsMonths, gross, previous.company.customerFunds);
    // Cash taken by more receivables and funds held; freed by more payables
    // and customer balances.
    workingCapital = changeOf(payables, previous.company.payables)
      .plus(changeOf(balances, previous.company.customerBalances))
      .minus(changeOf(receivables, previous.company.receivables))
      .minus(changeOf(funds, previous.company.customerFunds));
    company.receivables = receivables;
    company.payables = payables;
    company.customerBalances = balances;
    company.customerFunds = funds;
    company.fixedAssets = (previous.company.fixedAssets ?? ZERO).plus(capex).minus(depreciation);
    company.shareCapital = previous.company.shareCapital ?? ZERO;
    company.retainedEarnings = (previous.company.retainedEarnings ?? ZERO).plus(netIncome);
  }
  company.workingCapitalChange = workingCapital;
  company.equityRaised = ZERO;
  company.cashAtMonthEnd = previousCash.plus(netIncome).plus(depreciation).plus(workingCapital).minus(capex);
}

// The position at its ratio to this month's base; unchanged when the
// company had no ratio for it.
function positionOf(driver: Derived | null, base: Decimal, previous: Decimal | undefined): Decimal {
  if (driver === null) {
    return previous ?? ZERO;
  }
  return base.times(driver.value);
}

function changeOf(value: Decimal, previous: Decimal | undefined): Decimal {
  return value.minus(previous ?? ZERO);
}

// ---------- What the pro forma says about cash ----------

// The last projected month that ends with cash; null when cash never runs
// out within the projection.
export function lastMonthWithCash(projected: FinancialMonth[]): { month: string | null; runsOut: boolean } {
  let lastWithCash: string | null = null;
  for (const month of projected) {
    const cash: Decimal = month.company.cashAtMonthEnd ?? ZERO;
    if (!cash.greaterThan(ZERO)) {
      return { month: lastWithCash, runsOut: true };
    }
    lastWithCash = month.month;
  }
  return { month: lastWithCash, runsOut: false };
}

// ---------- What the features change ----------

// Per period: the pro forma with the features minus the one without.
export interface FeatureImpact {
  period: Period;
  netRevenue: Decimal;
  ebitda: Decimal;
  netIncome: Decimal;
  // At the period's end.
  cash: Decimal;
}

const IMPACT_LINES: ("netRevenue" | "ebitda" | "netIncome" | "cashAtMonthEnd")[] = ["netRevenue", "ebitda", "netIncome", "cashAtMonthEnd"];

export function featureImpact(withFeatures: FinancialPeriod[], baseline: FinancialPeriod[]): FeatureImpact[] {
  const impacts: FeatureImpact[] = [];
  for (let index: number = 0; index < withFeatures.length; index++) {
    const on: FinancialPeriod | undefined = withFeatures[index];
    const off: FinancialPeriod | undefined = baseline[index];
    if (on === undefined || off === undefined) {
      continue;
    }
    const change: Decimal[] = IMPACT_LINES.map((line: (typeof IMPACT_LINES)[number]): Decimal => (on.company[line] ?? ZERO).minus(off.company[line] ?? ZERO));
    impacts.push({ period: on.period, netRevenue: change[0] ?? ZERO, ebitda: change[1] ?? ZERO, netIncome: change[2] ?? ZERO, cash: change[3] ?? ZERO });
  }
  return impacts;
}
