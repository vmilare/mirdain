import { ONE, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";

// Guards the model runs on its inputs before computing anything.
// A bad input throws instead of producing a number: a P&L built on a 120%
// retention rate looks just as convincing as a correct one, so the model
// must refuse it loudly (core principle 1: the model is the source of truth).
// Each error names the input, so the person can find and fix it.

// Its own class so callers can tell "this input is out of range" (show it to
// the person) from a bug (log it). Learning log 2026-10-29: "Custom error
// classes".
export class ModelInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelInputError";
  }
}

export function requireFraction(name: string, value: Decimal): void {
  if (value.lessThan(ZERO) || value.greaterThan(ONE)) {
    throw new ModelInputError(`${name} must be between 0 and 1, got ${value.toString()}`);
  }
}

export function requireNonNegative(name: string, value: Decimal): void {
  if (value.isNegative() && !value.isZero()) {
    throw new ModelInputError(`${name} can't be negative, got ${value.toString()}`);
  }
}

export function requireWholeNumberBetween(name: string, value: number, min: number, max: number): void {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new ModelInputError(`${name} must be a whole number from ${min} to ${max}, got ${value}`);
  }
}
