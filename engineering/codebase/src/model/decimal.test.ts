import { describe, expect, it } from "vitest";
import { decimalFromInteger, decimalFromString, sumDecimals, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";

describe("decimalFromString", (): void => {
  it("adds 0.1 and 0.2 exactly, unlike a float", (): void => {
    const result: Decimal = decimalFromString("0.1").plus(decimalFromString("0.2"));

    expect(result.toString()).toBe("0.3");
  });

  it("keeps every digit of a large amount", (): void => {
    const result: Decimal = decimalFromString("12345678901234567890.12");

    expect(result.toString()).toBe("12345678901234567890.12");
  });

  it.each(["abc", "", " 1", "1,5", "1.234,56", "NaN", "Infinity"])(
    "rejects %j",
    (text: string): void => {
      expect((): Decimal => decimalFromString(text)).toThrow();
    },
  );

  it("divides with 28 significant digits", (): void => {
    const result: Decimal = decimalFromString("1").dividedBy(decimalFromString("3"));

    expect(result.toString()).toBe("0.3333333333333333333333333333");
  });

  it("writes very small and very large values without an exponent", (): void => {
    expect(decimalFromString("0.00000001").toString()).toBe("0.00000001");
    expect(decimalFromString("1e25").toString()).toBe("10000000000000000000000000");
  });

  it("rounds half to even, like Python's decimal", (): void => {
    expect(decimalFromString("2.5").toDecimalPlaces(0).toString()).toBe("2");
    expect(decimalFromString("3.5").toDecimalPlaces(0).toString()).toBe("4");
  });
});

describe("decimalFromInteger", (): void => {
  it("converts a whole number", (): void => {
    expect(decimalFromInteger(36).toString()).toBe("36");
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])("rejects %s", (value: number): void => {
    expect((): Decimal => decimalFromInteger(value)).toThrow();
  });
});

describe("sumDecimals", (): void => {
  it("adds a list of amounts", (): void => {
    const amounts: Decimal[] = [
      decimalFromString("1000.10"),
      decimalFromString("2000.20"),
      decimalFromString("0.70"),
    ];

    expect(sumDecimals(amounts).toString()).toBe("3001");
  });

  it("returns zero for an empty list", (): void => {
    expect(sumDecimals([]).equals(ZERO)).toBe(true);
  });
});
