import { describe, expect, it } from "vitest";
import { decimalFromString } from "../model/decimal.ts";
import { effectOf } from "./levers.ts";

// Whether a value driver helps or hurts the result (decision log,
// 2026-11-30): read from the sign of the metric's swing on the map, never
// guessed.
describe("a driver's effect on the result", (): void => {
  it("helps when the metric moves the way that raises the result", (): void => {
    // Retention: more is better (positive swing).
    expect(effectOf("up", decimalFromString("107100000"))).toBe("helps");
    // Cost to serve: less is better (negative swing).
    expect(effectOf("down", decimalFromString("-43400000"))).toBe("helps");
  });

  it("hurts when it moves the other way", (): void => {
    expect(effectOf("down", decimalFromString("107100000"))).toBe("hurts");
    expect(effectOf("up", decimalFromString("-43400000"))).toBe("hurts");
  });

  it("is neutral when the metric doesn't move the result", (): void => {
    expect(effectOf("up", decimalFromString("0"))).toBe("neutral");
    expect(effectOf("down", decimalFromString("0"))).toBe("neutral");
  });
});
