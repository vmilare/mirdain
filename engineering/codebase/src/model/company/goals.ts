import { decimalFromInteger, decimalFromString, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { FinancialLine, FinancialMonth, ProductFinancials } from "./financials.ts";

// The company's goals as facts the model can check (PRD 02, R2; founder,
// 2026-12-04). Finance accepts at most three, written by the Head of
// Product in plain words and translated by the analyst. Each is a
// measure, a direction, a value and, for a target, a month: "EBITDA over
// a year at least R$ 0 by December 2027". A limit has no month: it must
// hold in every projected month ("cash never below R$ 150M"). Pure (core
// principle 1): the same months always give the same answer.

export type GoalMetric = "netRevenue" | "revenueGrowth" | "ebitda" | "ebitdaMargin" | "netIncome" | "cash" | "runwayMonths";

export const GOAL_METRICS: GoalMetric[] = ["netRevenue", "revenueGrowth", "ebitda", "ebitdaMargin", "netIncome", "cash", "runwayMonths"];

export type GoalComparator = "atLeast" | "atMost";

export const GOAL_COMPARATORS: GoalComparator[] = ["atLeast", "atMost"];

// How each measure's value is written: BRL, a fraction ("0.2" for 20%) or
// months.
export type GoalUnit = "brl" | "rate" | "months";

export const GOAL_UNITS: Record<GoalMetric, GoalUnit> = {
  netRevenue: "brl",
  revenueGrowth: "rate",
  ebitda: "brl",
  ebitdaMargin: "rate",
  netIncome: "brl",
  cash: "brl",
  runwayMonths: "months",
};

export interface GoalFact {
  metric: GoalMetric;
  comparator: GoalComparator;
  value: Decimal;
  // The month a target must be reached by (YYYY-MM); null for a limit.
  byMonth: string | null;
}

// A measure read at one month. Flows (revenue, EBITDA, net income) are the
// twelve months to it; cash is the month-end balance; runway is cash over
// the last three months' average net burn. value is null only for runway
// when cash isn't falling: no burn, so no end to the cash.
export interface MetricReading {
  month: string;
  value: Decimal | null;
}

export type GoalStatus = "met" | "missed" | "holds" | "breaks" | "beyond" | "unknown";

export interface GoalCheck {
  status: GoalStatus;
  // A target: its month (or the projection's last, when "beyond"). A limit:
  // the worst month, the first that breaks it when it breaks.
  reading: MetricReading | null;
}

export type Alignment = "pro" | "against" | "neutral";

export interface GoalEffect {
  alignment: Alignment;
  // For a feature: the measure without and with it, where the goal is read.
  // For a product: its own share of the measure (or its own ratio).
  without: MetricReading | null;
  with: MetricReading | null;
}

const YEAR: number = 12;
const BURN_MONTHS: number = 3;

// Differences smaller than these are noise, not a direction.
const NOISE: Record<GoalUnit, Decimal> = {
  brl: decimalFromString("1"),
  rate: decimalFromString("0.0001"),
  months: decimalFromString("0.05"),
};

// ---------- Reading a measure ----------

// The measure at months[index], or null without enough months before it.
export function metricAt(months: FinancialMonth[], index: number, metric: GoalMetric): MetricReading | null {
  const month: FinancialMonth | undefined = months[index];
  if (month === undefined) {
    return null;
  }
  switch (metric) {
    case "netRevenue":
    case "ebitda":
    case "netIncome": {
      const total: Decimal | null = yearOf(months, index, metric);
      return total === null ? null : { month: month.month, value: total };
    }
    case "revenueGrowth": {
      const now: Decimal | null = yearOf(months, index, "netRevenue");
      const before: Decimal | null = yearOf(months, index - YEAR, "netRevenue");
      if (now === null || before === null || !before.greaterThan(ZERO)) {
        return null;
      }
      return { month: month.month, value: now.dividedBy(before).minus(decimalFromInteger(1)) };
    }
    case "ebitdaMargin": {
      const ebitda: Decimal | null = yearOf(months, index, "ebitda");
      const revenue: Decimal | null = yearOf(months, index, "netRevenue");
      if (ebitda === null || revenue === null || !revenue.greaterThan(ZERO)) {
        return null;
      }
      return { month: month.month, value: ebitda.dividedBy(revenue) };
    }
    case "cash": {
      const cash: Decimal | undefined = month.company.cashAtMonthEnd;
      return cash === undefined ? null : { month: month.month, value: cash };
    }
    case "runwayMonths":
      return runwayAt(months, index);
  }
}

// A line added up over the twelve months to months[index].
function yearOf(months: FinancialMonth[], index: number, line: FinancialLine): Decimal | null {
  if (index < YEAR - 1) {
    return null;
  }
  let total: Decimal = ZERO;
  for (let offset: number = index - YEAR + 1; offset <= index; offset++) {
    const value: Decimal | undefined = months[offset]?.company[line];
    if (value === undefined) {
      return null;
    }
    total = total.plus(value);
  }
  return total;
}

// Months of cash left at the last three months' pace (Company › Cash burn
// and runway reads it the same way).
function runwayAt(months: FinancialMonth[], index: number): MetricReading | null {
  const month: FinancialMonth | undefined = months[index];
  const before: FinancialMonth | undefined = months[index - BURN_MONTHS];
  const cash: Decimal | undefined = month?.company.cashAtMonthEnd;
  const earlier: Decimal | undefined = before?.company.cashAtMonthEnd;
  if (month === undefined || cash === undefined || earlier === undefined) {
    return null;
  }
  const burn: Decimal = earlier.minus(cash).dividedBy(decimalFromInteger(BURN_MONTHS));
  if (!burn.greaterThan(ZERO)) {
    return { month: month.month, value: null };
  }
  return { month: month.month, value: cash.dividedBy(burn) };
}

// ---------- Checking a goal on the pro forma ----------

// A target is read at its month, in the actual months or the projected
// ones; past the projection it is "beyond", read at the last month. A limit
// must hold in every projected month.
export function checkGoal(goal: GoalFact, actuals: FinancialMonth[], projected: FinancialMonth[]): GoalCheck {
  const months: FinancialMonth[] = actuals.concat(projected);
  if (goal.byMonth === null) {
    return checkLimit(goal, months, actuals.length);
  }
  const at: { index: number; beyond: boolean } | null = indexForTarget(months, goal.byMonth);
  if (at === null) {
    return { status: "unknown", reading: null };
  }
  const reading: MetricReading | null = metricAt(months, at.index, goal.metric);
  if (reading === null) {
    return { status: "unknown", reading: null };
  }
  if (at.beyond) {
    return { status: "beyond", reading: reading };
  }
  return { status: satisfies(goal, reading) ? "met" : "missed", reading: reading };
}

function checkLimit(goal: GoalFact, months: FinancialMonth[], firstProjected: number): GoalCheck {
  let worst: MetricReading | null = null;
  for (let index: number = firstProjected; index < months.length; index++) {
    const reading: MetricReading | null = metricAt(months, index, goal.metric);
    if (reading === null) {
      continue;
    }
    if (!satisfies(goal, reading)) {
      return { status: "breaks", reading: reading };
    }
    if (worst === null || isWorse(goal, reading, worst)) {
      worst = reading;
    }
  }
  return worst === null ? { status: "unknown", reading: null } : { status: "holds", reading: worst };
}

// The month a target is read at: its own, or the last one when it lies
// past the projection. Null when it's before the months there are.
function indexForTarget(months: FinancialMonth[], byMonth: string): { index: number; beyond: boolean } | null {
  const index: number = months.findIndex((month: FinancialMonth): boolean => month.month === byMonth);
  if (index >= 0) {
    return { index: index, beyond: false };
  }
  const last: FinancialMonth | undefined = months[months.length - 1];
  if (last !== undefined && byMonth > last.month) {
    return { index: months.length - 1, beyond: true };
  }
  return null;
}

export function satisfies(goal: GoalFact, reading: MetricReading): boolean {
  // No burn: the runway has no end, above any floor and over any ceiling.
  if (reading.value === null) {
    return goal.comparator === "atLeast";
  }
  return goal.comparator === "atLeast" ? reading.value.greaterThanOrEqualTo(goal.value) : reading.value.lessThanOrEqualTo(goal.value);
}

// Is a further from the goal than b? Going from b to a hurts it.
function isWorse(goal: GoalFact, a: MetricReading, b: MetricReading): boolean {
  return towardGoal(goal, b, a) < 0;
}

// +1 when moving from `from` to `to` helps the goal, −1 when it hurts, 0
// when the change is noise. A runway with no end ranks above any number.
function towardGoal(goal: GoalFact, from: MetricReading, to: MetricReading): number {
  if (from.value === null && to.value === null) {
    return 0;
  }
  let change: number;
  if (from.value === null) {
    change = -1;
  } else if (to.value === null) {
    change = 1;
  } else {
    const difference: Decimal = to.value.minus(from.value);
    if (difference.abs().lessThan(NOISE[GOAL_UNITS[goal.metric]])) {
      return 0;
    }
    change = difference.greaterThan(ZERO) ? 1 : -1;
  }
  return goal.comparator === "atLeast" ? change : -change;
}

// ---------- Pro or against ----------

// A feature's effect on a goal: the pro forma with its case against the
// one without, where the goal is read (a target's month, a limit's worst
// month). Pro when it moves the measure toward the goal, against when away.
export function featureEffect(goal: GoalFact, actuals: FinancialMonth[], without: FinancialMonth[], withFeature: FinancialMonth[]): GoalEffect {
  const before: MetricReading | null = readForGoal(goal, actuals, without);
  const after: MetricReading | null = readForGoal(goal, actuals, withFeature);
  if (before === null || after === null) {
    return { alignment: "neutral", without: before, with: after };
  }
  return { alignment: alignmentOf(towardGoal(goal, before, after)), without: before, with: after };
}

function readForGoal(goal: GoalFact, actuals: FinancialMonth[], projected: FinancialMonth[]): MetricReading | null {
  if (goal.byMonth !== null) {
    return checkGoal(goal, actuals, projected).reading;
  }
  // A limit: the worst projected month, whether or not it breaks.
  const months: FinancialMonth[] = actuals.concat(projected);
  let worst: MetricReading | null = null;
  for (let index: number = actuals.length; index < months.length; index++) {
    const reading: MetricReading | null = metricAt(months, index, goal.metric);
    if (reading !== null && (worst === null || isWorse(goal, reading, worst))) {
      worst = reading;
    }
  }
  return worst;
}

// A product's own part in a goal. A target reads the twelve months to its
// month; a limit, the whole projection. For a sum (revenue, EBITDA, net
// income, cash, runway), whether its own contribution adds to the
// company's: its net revenue for revenue, its contribution (net revenue
// less its own costs) for the rest. For a ratio (growth, margin), whether
// on its own it reaches the goal's value.
export function productEffect(goal: GoalFact, actuals: FinancialMonth[], projected: FinancialMonth[], productId: string): GoalEffect {
  const months: FinancialMonth[] = actuals.concat(projected);
  const window: MonthRange | null = productWindow(goal, actuals.length, months);
  if (window === null) {
    return { alignment: "neutral", without: null, with: null };
  }
  const own: MetricReading | null = productReading(goal, months, window, productId);
  if (own === null || own.value === null) {
    return { alignment: "neutral", without: null, with: own };
  }
  return { alignment: productAlignment(goal, own.value), without: null, with: own };
}

function productAlignment(goal: GoalFact, own: Decimal): Alignment {
  if (goal.metric === "revenueGrowth" || goal.metric === "ebitdaMargin") {
    return satisfies(goal, { month: "", value: own }) ? "pro" : "against";
  }
  if (own.abs().lessThan(NOISE[GOAL_UNITS[goal.metric]])) {
    return "neutral";
  }
  const adds: boolean = own.greaterThan(ZERO);
  return adds === (goal.comparator === "atLeast") ? "pro" : "against";
}

// Months from first to last, both included.
interface MonthRange {
  first: number;
  last: number;
}

function productWindow(goal: GoalFact, firstProjected: number, months: FinancialMonth[]): MonthRange | null {
  if (goal.byMonth === null) {
    return firstProjected < months.length ? { first: firstProjected, last: months.length - 1 } : null;
  }
  const at: { index: number; beyond: boolean } | null = indexForTarget(months, goal.byMonth);
  if (at === null || at.index < YEAR - 1) {
    return null;
  }
  return { first: at.index - YEAR + 1, last: at.index };
}

function productReading(goal: GoalFact, months: FinancialMonth[], window: MonthRange, productId: string): MetricReading | null {
  const month: FinancialMonth | undefined = months[window.last];
  const revenue: Decimal | null = productSum(months, window, productId, "netRevenue");
  const contribution: Decimal | null = productSum(months, window, productId, "contribution");
  if (month === undefined || revenue === null || contribution === null) {
    return null;
  }
  switch (goal.metric) {
    case "netRevenue":
      return { month: month.month, value: revenue };
    case "revenueGrowth": {
      // The last twelve months of the window against the twelve before.
      const now: Decimal | null = productSum(months, { first: window.last - YEAR + 1, last: window.last }, productId, "netRevenue");
      const before: Decimal | null = productSum(months, { first: window.last - 2 * YEAR + 1, last: window.last - YEAR }, productId, "netRevenue");
      if (now === null || before === null || !before.greaterThan(ZERO)) {
        return null;
      }
      return { month: month.month, value: now.dividedBy(before).minus(decimalFromInteger(1)) };
    }
    case "ebitdaMargin":
      return revenue.greaterThan(ZERO) ? { month: month.month, value: contribution.dividedBy(revenue) } : null;
    case "ebitda":
    case "netIncome":
    case "cash":
    case "runwayMonths":
      return { month: month.month, value: contribution };
  }
}

function productSum(months: FinancialMonth[], window: MonthRange, productId: string, line: "netRevenue" | "contribution"): Decimal | null {
  if (window.first < 0) {
    return null;
  }
  let total: Decimal = ZERO;
  for (let offset: number = window.first; offset <= window.last; offset++) {
    const product: ProductFinancials | undefined = months[offset]?.products.find((item: ProductFinancials): boolean => item.productId === productId);
    const value: Decimal | undefined = product?.lines[line];
    if (value === undefined) {
      return null;
    }
    total = total.plus(value);
  }
  return total;
}

function alignmentOf(direction: number): Alignment {
  if (direction > 0) {
    return "pro";
  }
  if (direction < 0) {
    return "against";
  }
  return "neutral";
}

// ---------- The month a feature's case must pay back by ----------

// The main goal's month as a month of a feature's case (founder,
// 2026-12-04: the bar went; a feature pays back on the company's
// timeframe). A case's month 1 is the first projected month, the one after
// the last actual month, the same as on the pro forma. Null when the goal
// has no month (a limit) or its month isn't after the last actual one; a
// goal past the case's last month gives the last month.
export function caseMonthForGoal(goal: GoalFact, lastActualMonth: string, horizonMonths: number): number | null {
  if (goal.byMonth === null) {
    return null;
  }
  const months: number = monthsBetween(lastActualMonth, goal.byMonth);
  if (months < 1) {
    return null;
  }
  return Math.min(months, horizonMonths);
}

// "2026-10" to "2027-12" is 14 months.
function monthsBetween(from: string, to: string): number {
  return monthNumber(to) - monthNumber(from);
}

function monthNumber(month: string): number {
  const year: number = Number(month.slice(0, 4));
  const monthOfYear: number = Number(month.slice(5, 7));
  return year * 12 + monthOfYear;
}
