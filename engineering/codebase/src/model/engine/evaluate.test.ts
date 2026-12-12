import { describe, expect, it } from "vitest";
import { ModelInputError } from "../checks.ts";
import { decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import { evaluateTree, everyMonth, seriesOf, valueIn } from "./evaluate.ts";
import type { InputValue, InputValues, TreeResult } from "./evaluate.ts";
import type { NodeBound, NodeId, Operation, TreeNode } from "./tree.ts";

// Small round numbers, so each expected value can be checked by hand.

function node(id: NodeId, operation: Operation, bound: NodeBound = "none"): TreeNode {
  return { id: id, unit: "count", bound: bound, operation: operation };
}

function input(id: NodeId, bound: NodeBound = "none"): TreeNode {
  return node(id, { kind: "input" }, bound);
}

function d(text: string): Decimal {
  return decimalFromString(text);
}

function values(pairs: [NodeId, string][]): InputValues {
  const inputs: InputValues = new Map();
  for (const [id, text] of pairs) {
    inputs.set(id, everyMonth(d(text)));
  }
  return inputs;
}

function run(nodes: TreeNode[], inputs: InputValues, months: number): TreeResult {
  const checked: CheckedTree = checkTree({ name: "test", nodes: nodes });
  return evaluateTree(checked, inputs, months);
}

// A node's series as text, to compare with toEqual.
function texts(result: TreeResult, id: NodeId): string[] {
  return seriesOf(result, id).map((value: Decimal): string => value.toString());
}

describe("evaluateTree: each operation", (): void => {
  it("input: the same value every month", (): void => {
    const result: TreeResult = run([input("a")], values([["a", "7"]]), 3);
    expect(texts(result, "a")).toEqual(["7", "7", "7"]);
  });

  it("input: one value per month", (): void => {
    const inputs: InputValues = new Map();
    inputs.set("a", { kind: "by-month", values: [d("1"), d("2"), d("3")] });
    const result: TreeResult = run([input("a")], inputs, 3);
    expect(texts(result, "a")).toEqual(["1", "2", "3"]);
  });

  it("constant", (): void => {
    const result: TreeResult = run([node("one", { kind: "constant", value: "1" })], new Map(), 2);
    expect(texts(result, "one")).toEqual(["1", "1"]);
  });

  it("sum, difference, product and quotient", (): void => {
    const result: TreeResult = run(
      [
        input("a"),
        input("b"),
        node("sum", { kind: "sum", terms: ["a", "b", "b"] }),
        node("difference", { kind: "difference", from: "a", subtract: "b" }),
        node("product", { kind: "product", factors: ["a", "b", "b"] }),
        node("quotient", { kind: "quotient", dividend: "a", divisor: "b" }),
      ],
      values([["a", "10"], ["b", "4"]]),
      1,
    );
    expect(texts(result, "sum")).toEqual(["18"]);
    expect(texts(result, "difference")).toEqual(["6"]);
    expect(texts(result, "product")).toEqual(["160"]);
    expect(texts(result, "quotient")).toEqual(["2.5"]);
  });

  it("trend: month 1 is the start, then the slope adds up", (): void => {
    const result: TreeResult = run(
      [input("start"), input("slope"), node("t", { kind: "trend", start: "start", slopePerMonth: "slope" })],
      values([["start", "0.9"], ["slope", "-0.01"]]),
      3,
    );
    expect(texts(result, "t")).toEqual(["0.9", "0.89", "0.88"]);
  });

  it("compound: a stock that shrinks by the rate each month", (): void => {
    const result: TreeResult = run(
      [input("start"), input("rate"), node("c", { kind: "compound", startValue: "start", rate: "rate" })],
      values([["start", "1000"], ["rate", "0.9"]]),
      3,
    );
    expect(texts(result, "c")).toEqual(["900", "810", "729"]);
  });

  it("stock: keeps a share of itself each month and gains the inflow", (): void => {
    // 1000 × 0.9 + 50 = 950; 950 × 0.9 + 50 = 905; 905 × 0.9 + 50 = 864.5
    const result: TreeResult = run(
      [input("start"), input("rate"), input("in"), node("s", { kind: "stock", startValue: "start", rate: "rate", inflow: "in" })],
      values([["start", "1000"], ["rate", "0.9"], ["in", "50"]]),
      3,
    );
    expect(texts(result, "s")).toEqual(["950", "905", "864.5"]);
  });

  it("stock with no inflow is the same as compound", (): void => {
    const result: TreeResult = run(
      [
        input("start"),
        input("rate"),
        input("none"),
        node("s", { kind: "stock", startValue: "start", rate: "rate", inflow: "none" }),
        node("c", { kind: "compound", startValue: "start", rate: "rate" }),
      ],
      values([["start", "1000"], ["rate", "0.9"], ["none", "0"]]),
      4,
    );
    expect(texts(result, "s")).toEqual(texts(result, "c"));
  });

  it("switch-at: before until the month, after from it on", (): void => {
    const result: TreeResult = run(
      [input("m"), input("x"), input("y"), node("s", { kind: "switch-at", month: "m", before: "x", after: "y" })],
      values([["m", "2"], ["x", "1"], ["y", "5"]]),
      3,
    );
    expect(texts(result, "s")).toEqual(["1", "5", "5"]);
  });

  it("in-month: the value in one month, zero elsewhere", (): void => {
    const result: TreeResult = run(
      [input("m"), input("v"), node("once", { kind: "in-month", month: "m", value: "v" })],
      values([["m", "1"], ["v", "5000"]]),
      3,
    );
    expect(texts(result, "once")).toEqual(["5000", "0", "0"]);
  });

  it("ramp: zero before the start, then a straight line up to 1, then 1", (): void => {
    const result: TreeResult = run(
      [input("start"), input("length"), node("r", { kind: "ramp", start: "start", months: "length" })],
      values([["start", "2"], ["length", "4"]]),
      7,
    );
    expect(texts(result, "r")).toEqual(["0", "0.25", "0.5", "0.75", "1", "1", "1"]);
  });

  it("ramp of 0 months: a step at the start", (): void => {
    const result: TreeResult = run(
      [input("start"), input("length"), node("r", { kind: "ramp", start: "start", months: "length" })],
      values([["start", "2"], ["length", "0"]]),
      3,
    );
    expect(texts(result, "r")).toEqual(["0", "1", "1"]);
  });

  it("ramp: refuses a length that isn't a whole number of months", (): void => {
    const nodes: TreeNode[] = [input("start"), input("length"), node("r", { kind: "ramp", start: "start", months: "length" })];
    expect((): TreeResult => run(nodes, values([["start", "1"], ["length", "2.5"]]), 3)).toThrow(ModelInputError);
    expect((): TreeResult => run(nodes, values([["start", "1"], ["length", "-1"]]), 3)).toThrow(ModelInputError);
  });

  it("cumulative: a running total", (): void => {
    const inputs: InputValues = new Map();
    inputs.set("x", { kind: "by-month", values: [d("-100"), d("30"), d("80")] });
    const result: TreeResult = run([input("x"), node("total", { kind: "cumulative", of: "x" })], inputs, 3);
    expect(texts(result, "total")).toEqual(["-100", "-70", "10"]);
  });

  it("present-value: each month divided by (1 + rate)^month", (): void => {
    // 110 ÷ 1.1 = 100, then 121 ÷ 1.21 = 100.
    const inputs: InputValues = new Map();
    inputs.set("flow", { kind: "by-month", values: [d("110"), d("121")] });
    inputs.set("rate", everyMonth(d("0.1")));
    const result: TreeResult = run(
      [input("flow"), input("rate"), node("pv", { kind: "present-value", of: "flow", ratePerMonth: "rate" })],
      inputs,
      2,
    );
    expect(texts(result, "pv")).toEqual(["100", "200"]);
  });

  it("trailing-12: the last twelve months, fewer at the start", (): void => {
    const result: TreeResult = run([input("x"), node("t12", { kind: "trailing-12", of: "x" })], values([["x", "10"]]), 14);
    expect(valueIn(result, "t12", 1).toString()).toBe("10");
    expect(valueIn(result, "t12", 12).toString()).toBe("120");
    expect(valueIn(result, "t12", 14).toString()).toBe("120");
  });
});

describe("evaluateTree: refusing bad inputs", (): void => {
  it("an input with no value", (): void => {
    expect((): TreeResult => run([input("a")], new Map(), 1)).toThrow('Input "a" has no value');
  });

  it("a value for a node that isn't an input (a typo)", (): void => {
    expect((): TreeResult => run([input("a")], values([["a", "1"], ["b", "2"]]), 1)).toThrow('"b" has a value but isn\'t an input');
  });

  it("a by-month value with the wrong number of months", (): void => {
    const inputs: InputValues = new Map();
    const short: InputValue = { kind: "by-month", values: [d("1")] };
    inputs.set("a", short);
    expect((): TreeResult => run([input("a")], inputs, 2)).toThrow("has 1 monthly values; the horizon is 2 months");
  });

  it("a horizon out of range", (): void => {
    expect((): TreeResult => run([input("a")], values([["a", "1"]]), 0)).toThrow("Horizon in months");
    expect((): TreeResult => run([input("a")], values([["a", "1"]]), 121)).toThrow("Horizon in months");
  });

  it("a fraction pushed out of range by a trend, naming the month", (): void => {
    expect((): TreeResult => run(
      [input("start"), input("slope"), node("retention", { kind: "trend", start: "start", slopePerMonth: "slope" }, "fraction")],
      values([["start", "0.1"], ["slope", "-0.06"]]),
      3,
    )).toThrow('"retention" in month 3 must be between 0 and 1, got -0.02');
  });

  it("a negative value where it can't be", (): void => {
    expect((): TreeResult => run([input("cost", "non-negative")], values([["cost", "-1"]]), 1)).toThrow('"cost" in month 1 can\'t be negative');
  });

  it("a division by zero", (): void => {
    expect((): TreeResult => run(
      [input("a"), input("b"), node("q", { kind: "quotient", dividend: "a", divisor: "b" })],
      values([["a", "1"], ["b", "0"]]),
      1,
    )).toThrow('"b" is zero in month 1');
  });

  it("a switch month that isn't a whole month of the horizon", (): void => {
    const nodes: TreeNode[] = [input("m"), input("x"), node("s", { kind: "switch-at", month: "m", before: "x", after: "x" })];
    expect((): TreeResult => run(nodes, values([["m", "4"], ["x", "1"]]), 3)).toThrow('"m" must be a whole month from 1 to 3');
    expect((): TreeResult => run(nodes, values([["m", "1.5"], ["x", "1"]]), 3)).toThrow(ModelInputError);
  });
});

describe("evaluateTree: purity", (): void => {
  it("gives the same digits for the same tree and inputs", (): void => {
    const nodes: TreeNode[] = [input("a"), input("b"), node("q", { kind: "quotient", dividend: "a", divisor: "b" })];
    const first: TreeResult = run(nodes, values([["a", "1"], ["b", "3"]]), 2);
    const second: TreeResult = run(nodes, values([["a", "1"], ["b", "3"]]), 2);
    expect(texts(first, "q")).toEqual(texts(second, "q"));
  });
});
