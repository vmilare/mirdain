import { expect } from "vitest";
import { decimalFromString } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";

// Compares by value, so "0.50" and "0.5" count as equal. decimal.js drops
// trailing zeros, while expected values copied from elsewhere (a calculator,
// Python) often keep them. On failure, Vitest shows both numbers as text.
export function expectDecimal(actual: Decimal, expected: string): void {
  const expectedValue: Decimal = decimalFromString(expected);
  expect(actual.toString()).toBe(expectedValue.toString());
}

// Array access that fails the test with a clear message instead of
// returning undefined (our tsconfig makes `list[i]` possibly undefined).
export function itemAt<T>(items: readonly T[], index: number): T {
  const item: T | undefined = items[index];
  if (item === undefined) {
    throw new Error(`No item at index ${index} (length ${items.length})`);
  }
  return item;
}
