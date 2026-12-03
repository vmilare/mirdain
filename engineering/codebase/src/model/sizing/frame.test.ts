import { describe, expect, it } from "vitest";
import { defaultDriverFrame, frameProblems } from "./frame.ts";
import type { Factor, Frame } from "./frame.ts";

function factor(id: string, unit: Factor["unit"]): Factor {
  return { id: id, name: id, unit: unit, why: "test" };
}

describe("frameProblems", (): void => {
  it("accepts the default frame for any driver", (): void => {
    expect(frameProblems(defaultDriverFrame("rate"), { kind: "driver", unit: "rate" })).toEqual([]);
    expect(frameProblems(defaultDriverFrame("brl"), { kind: "driver", unit: "brl" })).toEqual([]);
  });

  it("accepts a longer frame whose one unit is the driver's", (): void => {
    const frame: Frame = { factors: [factor("over60", "share"), factor("findsMode", "share"), factor("keepsUsing", "share"), factor("effect", "rate")] };
    expect(frameProblems(frame, { kind: "driver", unit: "rate" })).toEqual([]);
  });

  it("accepts counts beside the unit: purchases × ticket is BRL", (): void => {
    const frame: Frame = { factors: [factor("reach", "share"), factor("purchases", "count"), factor("ticket", "brl")] };
    expect(frameProblems(frame, { kind: "driver", unit: "brl" })).toEqual([]);
  });

  it("refuses a frame that ends in another unit", (): void => {
    const frame: Frame = { factors: [factor("reach", "share"), factor("ticket", "brl")] };
    expect(frameProblems(frame, { kind: "driver", unit: "rate" })).toHaveLength(1);
  });

  it("refuses two factors with a unit, or none", (): void => {
    const two: Frame = { factors: [factor("price", "brl"), factor("cost", "brl")] };
    const none: Frame = { factors: [factor("a", "share"), factor("b", "count")] };
    expect(frameProblems(two, { kind: "cost" }).length).toBeGreaterThan(0);
    expect(frameProblems(none, { kind: "cost" }).length).toBeGreaterThan(0);
  });

  it("needs 2 to 6 factors for a driver, 1 to 6 for a cost", (): void => {
    const one: Frame = { factors: [factor("squad", "brl")] };
    const seven: Frame = {
      factors: [factor("a", "share"), factor("b", "share"), factor("c", "share"), factor("d", "share"), factor("e", "share"), factor("f", "share"), factor("g", "rate")],
    };
    expect(frameProblems(one, { kind: "cost" })).toEqual([]);
    expect(frameProblems({ factors: [factor("effect", "rate")] }, { kind: "driver", unit: "rate" }).length).toBeGreaterThan(0);
    expect(frameProblems(seven, { kind: "driver", unit: "rate" }).length).toBeGreaterThan(0);
  });

  it("refuses ids that can't be part of a node id, and repeated ids", (): void => {
    const bad: Frame = { factors: [factor("with space", "share"), factor("effect", "rate")] };
    const twice: Frame = { factors: [factor("reach", "share"), factor("reach", "share"), factor("effect", "rate")] };
    expect(frameProblems(bad, { kind: "driver", unit: "rate" }).length).toBeGreaterThan(0);
    expect(frameProblems(twice, { kind: "driver", unit: "rate" }).length).toBeGreaterThan(0);
  });
});
