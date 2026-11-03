import { Decimal } from "decimal.js";

// Model code never imports "decimal.js" directly. It uses the helpers in this
// file, so every number in the model follows the same precision and rounding.
export type { Decimal } from "decimal.js";

// A private copy of the Decimal class with our own settings. Changing the
// library's global settings instead would also change them for any other code
// that uses decimal.js. 28 significant digits and round-half-even are the
// defaults of Python's `decimal` module, and plenty for BRL amounts and rates.
// toExpNeg and toExpPos stop toString() from switching to exponent notation
// ("1e-8"): values are stored as text and exported to Excel, where plain
// digits are what a person expects to read.
const ModelDecimal: Decimal.Constructor = Decimal.clone({
  precision: 28,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -9e15,
  toExpPos: 9e15,
});

// Builds a Decimal from text such as "1234.56" or "0.02".
// It takes a string, never a number: by the time a value is a JavaScript
// number it may already carry a float error (0.1 + 0.2 is 0.30000000000000004)
// or have lost digits. Text typed in a form or read from a file is exact.
// Brazilian formats like "1.234,56" are rejected: converting them is the job
// of the code that reads user input, not of the model.
export function decimalFromString(text: string): Decimal {
  // Throws for text that isn't a number at all, like "abc" or "1,5".
  const value: Decimal = new ModelDecimal(text);

  // "NaN" and "Infinity" parse fine, but they can't be money or a rate.
  if (!value.isFinite()) {
    throw new Error(`Not a finite number: "${text}"`);
  }
  return value;
}

// Builds a Decimal from a whole JavaScript number, such as a month index.
// Whole numbers up to 2^53 are exact in a float, so this is safe where
// decimalFromString's warning doesn't apply. Fractions are rejected.
export function decimalFromInteger(value: number): Decimal {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`Not a safe whole number: ${value}`);
  }
  return new ModelDecimal(value);
}

export const ZERO: Decimal = decimalFromString("0");
export const ONE: Decimal = decimalFromString("1");

export function sumDecimals(values: Decimal[]): Decimal {
  let total: Decimal = ZERO;
  for (const value of values) {
    total = total.plus(value);
  }
  return total;
}
