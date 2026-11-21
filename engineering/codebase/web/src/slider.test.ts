import { describe, expect, it } from "vitest";
import { positionOf, rangeOf, STEPS, valueAt } from "./slider.ts";
import type { SliderRange } from "./slider.ts";

describe("an assumption's slider", (): void => {
  it("runs from the lower to the higher of pessimistic and optimistic", (): void => {
    expect(rangeOf("0.15", "0.1")).toEqual(rangeOf("0.1", "0.15"));
    expect(rangeOf("0.8", "0.8")).toBeNull();
  });

  it("gives exact decimals at every position, and the ends exactly", (): void => {
    const range: SliderRange | null = rangeOf("0.004", "0.012");
    if (range === null) {
      throw new Error("A range");
    }
    expect(valueAt(0, range)).toBe("0.004");
    expect(valueAt(STEPS, range)).toBe("0.012");
    expect(valueAt(100, range)).toBe("0.008");
    expect(valueAt(1, range)).toBe("0.00404");
  });

  it("finds the position of a saved value, and keeps outside values at the ends", (): void => {
    const range: SliderRange | null = rangeOf("0.004", "0.012");
    if (range === null) {
      throw new Error("A range");
    }
    expect(positionOf("0.01", range)).toBe(150);
    expect(positionOf("0.02", range)).toBe(STEPS);
    expect(positionOf("0", range)).toBe(0);
  });
});
