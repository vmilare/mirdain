import { decimalFromInteger, decimalFromString } from "../../src/model/decimal.ts";
import type { Decimal } from "../../src/model/decimal.ts";

// A slider for an assumption's base value, between its pessimistic and
// optimistic values (PRD 05, R5). The browser's range input works in
// floating-point numbers, which money must never be (core principle 5). So
// the slider moves through whole positions 0…STEPS, and each position is
// turned into an exact Decimal here.

export const STEPS: number = 200;

export interface SliderRange {
  low: Decimal;
  high: Decimal;
}

// The two ends, lowest first (a pessimistic cost is the higher one); null
// when they're equal and there's nothing to slide.
export function rangeOf(pessimistic: string, optimistic: string): SliderRange | null {
  const first: Decimal = decimalFromString(pessimistic);
  const second: Decimal = decimalFromString(optimistic);
  if (first.equals(second)) {
    return null;
  }
  return first.lessThan(second) ? { low: first, high: second } : { low: second, high: first };
}

// The position nearest a value; a value outside the range sits at its end.
export function positionOf(value: string, range: SliderRange): number {
  const share: Decimal = decimalFromString(value).minus(range.low).dividedBy(range.high.minus(range.low));
  const position: number = share.times(decimalFromInteger(STEPS)).toDecimalPlaces(0).toNumber();
  return Math.min(STEPS, Math.max(0, position));
}

// The exact value at a position: low + (high − low) × position ÷ STEPS.
export function valueAt(position: number, range: SliderRange): string {
  const share: Decimal = decimalFromInteger(position).dividedBy(decimalFromInteger(STEPS));
  return range.low.plus(range.high.minus(range.low).times(share)).toString();
}
