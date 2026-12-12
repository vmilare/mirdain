import { describe, expect, it } from "vitest";
import { decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import { everyMonth } from "./evaluate.ts";
import type { InputValues } from "./evaluate.ts";
import { findInputBreakEven, firstMonthAtOrAboveZero, rankInputsBySwing } from "./results.ts";
import type { InputBreakEven, InputSwing } from "./results.ts";
import type { NodeId, Operation, TreeNode } from "./tree.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

function node(id: NodeId, operation: Operation): TreeNode {
  return { id: id, unit: "brl", bound: "none", operation: operation };
}

function inputsOf(pairs: [NodeId, string][]): InputValues {
  const inputs: InputValues = new Map();
  for (const [id, text] of pairs) {
    inputs.set(id, everyMonth(d(text)));
  }
  return inputs;
}

// A tiny business: 10 customers pay `price` a month; a one-off cost is paid
// in month 1. By month 3 it has earned 30 × price − cost.
const SHOP: CheckedTree = checkTree({
  name: "shop",
  nodes: [
    node("customers", { kind: "input" }),
    node("price", { kind: "input" }),
    node("cost", { kind: "input" }),
    node("firstMonth", { kind: "constant", value: "1" }),
    node("revenue", { kind: "product", factors: ["customers", "price"] }),
    node("oneOff", { kind: "in-month", month: "firstMonth", value: "cost" }),
    node("net", { kind: "difference", from: "revenue", subtract: "oneOff" }),
    node("cumulative", { kind: "cumulative", of: "net" }),
  ],
});

function shopInputs(): InputValues {
  return inputsOf([["customers", "10"], ["price", "10"], ["cost", "300"]]);
}

describe("firstMonthAtOrAboveZero", (): void => {
  it("finds the first month the running total reaches zero", (): void => {
    expect(firstMonthAtOrAboveZero([d("-300"), d("-100"), d("0"), d("100")])).toBe(3);
  });

  it("says null when it never does", (): void => {
    expect(firstMonthAtOrAboveZero([d("-3"), d("-2")])).toBeNull();
  });
});

describe("findInputBreakEven", (): void => {
  it("finds the price at which the shop pays back by month 3 (30 × price = 300)", (): void => {
    const result: InputBreakEven = findInputBreakEven(SHOP, shopInputs(), 3, {
      input: "price", from: d("0"), to: d("100"), cumulativeNode: "cumulative", targetMonth: 3,
    });
    expect(result.kind).toBe("found");
    if (result.kind === "found") {
      // On the paying side, within the search's precision of 10.
      expect(result.value.greaterThanOrEqualTo(d("10"))).toBe(true);
      expect(result.value.minus(d("10")).lessThan(d("0.0000001"))).toBe(true);
    }
  });

  it("works when the low end is the paying one (a cost)", (): void => {
    const result: InputBreakEven = findInputBreakEven(SHOP, shopInputs(), 3, {
      input: "cost", from: d("0"), to: d("1000"), cumulativeNode: "cumulative", targetMonth: 3,
    });
    expect(result.kind).toBe("found");
    if (result.kind === "found") {
      expect(result.value.lessThanOrEqualTo(d("300"))).toBe(true);
      expect(d("300").minus(result.value).lessThan(d("0.0000001"))).toBe(true);
    }
  });

  it("says when every value in the range pays back", (): void => {
    const result: InputBreakEven = findInputBreakEven(SHOP, shopInputs(), 3, {
      input: "price", from: d("20"), to: d("30"), cumulativeNode: "cumulative", targetMonth: 3,
    });
    expect(result.kind).toBe("pays-across-range");
  });

  it("says when no value in the range pays back", (): void => {
    const result: InputBreakEven = findInputBreakEven(SHOP, shopInputs(), 3, {
      input: "price", from: d("0"), to: d("5"), cumulativeNode: "cumulative", targetMonth: 3,
    });
    expect(result.kind).toBe("never-pays-in-range");
  });

  it("leaves the inputs it was given untouched", (): void => {
    const inputs: InputValues = shopInputs();
    findInputBreakEven(SHOP, inputs, 3, { input: "price", from: d("0"), to: d("100"), cumulativeNode: "cumulative", targetMonth: 3 });
    expect(inputs.get("price")).toEqual(everyMonth(d("10")));
  });
});

describe("rankInputsBySwing", (): void => {
  // total = a + b + c − d, read in month 1.
  const TOTAL: CheckedTree = checkTree({
    name: "total",
    nodes: [
      node("a", { kind: "input" }),
      node("b", { kind: "input" }),
      node("c", { kind: "input" }),
      node("d", { kind: "input" }),
      node("sum", { kind: "sum", terms: ["a", "b", "c"] }),
      node("total", { kind: "difference", from: "sum", subtract: "d" }),
    ],
  });
  const base: InputValues = inputsOf([["a", "0"], ["b", "0"], ["c", "0"], ["d", "0"]]);

  it("lists the inputs by how much they move the result, largest first", (): void => {
    const swings: InputSwing[] = rankInputsBySwing(TOTAL, base, 1, [
      { input: "a", low: d("0"), high: d("1") },
      { input: "b", low: d("0"), high: d("50") },
      { input: "c", low: d("0"), high: d("5") },
      { input: "d", low: d("0"), high: d("20") },
    ], "total", 1);

    expect(swings.map((swing: InputSwing): NodeId => swing.input)).toEqual(["b", "d", "c", "a"]);
  });

  it("keeps the sign: a cost swings the result down", (): void => {
    const swings: InputSwing[] = rankInputsBySwing(TOTAL, base, 1, [{ input: "d", low: d("0"), high: d("20") }], "total", 1);
    const first: InputSwing | undefined = swings[0];
    expect(first?.swing.toString()).toBe("-20");
    expect(first?.resultAtLow.toString()).toBe("0");
    expect(first?.resultAtHigh.toString()).toBe("-20");
  });

  it("keeps the given order for equal swings", (): void => {
    const swings: InputSwing[] = rankInputsBySwing(TOTAL, base, 1, [
      { input: "c", low: d("0"), high: d("5") },
      { input: "a", low: d("0"), high: d("5") },
    ], "total", 1);
    expect(swings.map((swing: InputSwing): NodeId => swing.input)).toEqual(["c", "a"]);
  });
});
