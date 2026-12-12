import { ModelInputError } from "../checks.ts";
import { decimalFromInteger, decimalFromString, ONE, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { CompoundOperation, ConstantOperation, CumulativeOperation, DifferenceOperation, InMonthOperation, NodeId, PresentValueOperation, ProductOperation, QuotientOperation, RampOperation, StockOperation, SumOperation, SwitchAtOperation, TrailingTwelveOperation, TrendOperation } from "./tree.ts";

// The twelve operations, one small function each. Every function returns a
// series: one value per month, index 0 for month 1. They read the series of
// the nodes they depend on through `read`, which the evaluator passes in
// once those nodes are computed.
//
// The arithmetic repeats the order of the original retention model step by
// step: rounded arithmetic isn't associative (2026-10-29 log, section 30), so
// a different order would change the last digits.

// The type of a function: takes a node id, returns that node's series.
export type ReadSeries = (id: NodeId) => Decimal[];

export function computeConstant(operation: ConstantOperation, months: number): Decimal[] {
  const value: Decimal = decimalFromString(operation.value);
  return fill(months, value);
}

// a + b + …, starting from the first term (not from zero), as the original
// code did.
export function computeSum(operation: SumOperation, read: ReadSeries, months: number): Decimal[] {
  return combineLeftToRight(operation.terms, read, months, (total: Decimal, next: Decimal): Decimal => total.plus(next));
}

// a × b × …, left to right.
export function computeProduct(operation: ProductOperation, read: ReadSeries, months: number): Decimal[] {
  return combineLeftToRight(operation.factors, read, months, (total: Decimal, next: Decimal): Decimal => total.times(next));
}

export function computeDifference(operation: DifferenceOperation, read: ReadSeries, months: number): Decimal[] {
  const from: Decimal[] = read(operation.from);
  const subtract: Decimal[] = read(operation.subtract);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    values.push(at(from, index).minus(at(subtract, index)));
  }
  return values;
}

export function computeQuotient(operation: QuotientOperation, read: ReadSeries, months: number): Decimal[] {
  const dividend: Decimal[] = read(operation.dividend);
  const divisor: Decimal[] = read(operation.divisor);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    const below: Decimal = at(divisor, index);
    if (below.isZero()) {
      throw new ModelInputError(`"${operation.divisor}" is zero in month ${index + 1}, so "${operation.dividend}" can't be divided by it`);
    }
    values.push(at(dividend, index).dividedBy(below));
  }
  return values;
}

// start + slope × (month − 1): month 1 uses the starting value.
export function computeTrend(operation: TrendOperation, read: ReadSeries, months: number): Decimal[] {
  const start: Decimal[] = read(operation.start);
  const slope: Decimal[] = read(operation.slopePerMonth);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    const monthsOfTrend: Decimal = decimalFromInteger(index);
    values.push(at(start, index).plus(at(slope, index).times(monthsOfTrend)));
  }
  return values;
}

// A stock: month 1 = start × rate in month 1; after that, last month × this
// month's rate. The start is read in month 1: the stock before the horizon.
export function computeCompound(operation: CompoundOperation, read: ReadSeries, months: number): Decimal[] {
  const rate: Decimal[] = read(operation.rate);
  let stock: Decimal = at(read(operation.startValue), 0);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    stock = stock.times(at(rate, index));
    values.push(stock);
  }
  return values;
}

// Last month's stock × this month's rate + this month's inflow. The order
// matters for the last digits (rounded arithmetic): multiply, then add.
export function computeStock(operation: StockOperation, read: ReadSeries, months: number): Decimal[] {
  const rate: Decimal[] = read(operation.rate);
  const inflow: Decimal[] = read(operation.inflow);
  let stock: Decimal = at(read(operation.startValue), 0);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    stock = stock.times(at(rate, index)).plus(at(inflow, index));
    values.push(stock);
  }
  return values;
}

// `before` until the switch month, `after` from it on.
export function computeSwitchAt(operation: SwitchAtOperation, read: ReadSeries, months: number): Decimal[] {
  const switchMonth: number = readMonth(operation.month, read, months);
  const before: Decimal[] = read(operation.before);
  const after: Decimal[] = read(operation.after);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    const month: number = index + 1;
    values.push(month >= switchMonth ? at(after, index) : at(before, index));
  }
  return values;
}

// The value in one month, zero in all the others.
export function computeInMonth(operation: InMonthOperation, read: ReadSeries, months: number): Decimal[] {
  const onlyMonth: number = readMonth(operation.month, read, months);
  const value: Decimal[] = read(operation.value);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    values.push(index + 1 === onlyMonth ? at(value, index) : ZERO);
  }
  return values;
}

export function computeCumulative(operation: CumulativeOperation, read: ReadSeries, months: number): Decimal[] {
  const of: Decimal[] = read(operation.of);
  let total: Decimal = ZERO;
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    total = total.plus(at(of, index));
    values.push(total);
  }
  return values;
}

// Running total of value ÷ (1 + rate)^month: what the flow up to each month
// is worth today, at the given monthly discount rate (DCF).
export function computePresentValue(operation: PresentValueOperation, read: ReadSeries, months: number): Decimal[] {
  const of: Decimal[] = read(operation.of);
  const rate: Decimal[] = read(operation.ratePerMonth);
  let total: Decimal = ZERO;
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    const discountFactor: Decimal = ONE.plus(at(rate, index)).pow(index + 1);
    total = total.plus(at(of, index).dividedBy(discountFactor));
    values.push(total);
  }
  return values;
}

// The sum of the last 12 months, this one included; fewer at the start.
export function computeTrailingTwelve(operation: TrailingTwelveOperation, read: ReadSeries, months: number): Decimal[] {
  const of: Decimal[] = read(operation.of);
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    let total: Decimal = ZERO;
    const first: number = Math.max(0, index - 11);
    for (let past: number = first; past <= index; past++) {
      total = total.plus(at(of, past));
    }
    values.push(total);
  }
  return values;
}

// 0 before the start month, then (months since start + 1) ÷ ramp length,
// capped at 1. Read once, like a launch month: the start and the length are
// whole numbers fixed for the case.
export function computeRamp(operation: RampOperation, read: ReadSeries, months: number): Decimal[] {
  const start: number = readMonth(operation.start, read, months);
  const length: Decimal = at(read(operation.months), 0);
  if (!length.isInteger() || length.lessThan(ZERO)) {
    throw new ModelInputError(`"${operation.months}" must be a whole number of months, 0 or more, got ${length.toString()}`);
  }
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    const month: number = index + 1;
    if (month < start) {
      values.push(ZERO);
      continue;
    }
    const share: Decimal = length.isZero() ? ONE : decimalFromInteger(month - start + 1).dividedBy(length);
    values.push(share.greaterThan(ONE) ? ONE : share);
  }
  return values;
}

// ---------- Helpers ----------

function combineLeftToRight(
  ids: NodeId[],
  read: ReadSeries,
  months: number,
  combine: (total: Decimal, next: Decimal) => Decimal,
): Decimal[] {
  const series: Decimal[][] = [];
  for (const id of ids) {
    series.push(read(id));
  }
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    let total: Decimal = at(firstOf(series), index);
    for (let position: number = 1; position < series.length; position++) {
      total = combine(total, at(at(series, position), index));
    }
    values.push(total);
  }
  return values;
}

// A month number read from a node (launch month, the month of a one-off
// cost): its value in month 1, which must be a whole month in the horizon.
function readMonth(id: NodeId, read: ReadSeries, months: number): number {
  const value: Decimal = at(read(id), 0);
  if (!value.isInteger() || value.lessThan(ONE) || value.greaterThan(decimalFromInteger(months))) {
    throw new ModelInputError(`"${id}" must be a whole month from 1 to ${months}, got ${value.toString()}`);
  }
  return value.toNumber();
}

function fill(months: number, value: Decimal): Decimal[] {
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    values.push(value);
  }
  return values;
}

function firstOf(series: Decimal[][]): Decimal[] {
  if (series.length === 0) {
    throw new ModelInputError("A sum or product needs at least one node");
  }
  return at(series, 0);
}

// Array access that fails loudly instead of returning undefined.
function at<T>(items: T[], index: number): T {
  const item: T | undefined = items[index];
  if (item === undefined) {
    throw new Error(`No value at position ${index}`);
  }
  return item;
}
