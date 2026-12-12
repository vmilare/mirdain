import { describe, expect, it } from "vitest";
import { dependenciesOf } from "./tree.ts";
import type { NodeId, Operation } from "./tree.ts";

// One row per operation: what it is, and the nodes it must report reading.
interface DependencyCase {
  operation: Operation;
  expected: NodeId[];
}

const CASES: DependencyCase[] = [
  { operation: { kind: "input" }, expected: [] },
  { operation: { kind: "constant", value: "1" }, expected: [] },
  { operation: { kind: "sum", terms: ["a", "b", "c"] }, expected: ["a", "b", "c"] },
  { operation: { kind: "difference", from: "a", subtract: "b" }, expected: ["a", "b"] },
  { operation: { kind: "product", factors: ["a", "b"] }, expected: ["a", "b"] },
  { operation: { kind: "quotient", dividend: "a", divisor: "b" }, expected: ["a", "b"] },
  { operation: { kind: "trend", start: "a", slopePerMonth: "b" }, expected: ["a", "b"] },
  { operation: { kind: "compound", startValue: "a", rate: "b" }, expected: ["a", "b"] },
  { operation: { kind: "stock", startValue: "a", rate: "b", inflow: "c" }, expected: ["a", "b", "c"] },
  { operation: { kind: "switch-at", month: "m", before: "a", after: "b" }, expected: ["m", "a", "b"] },
  { operation: { kind: "in-month", month: "m", value: "a" }, expected: ["m", "a"] },
  { operation: { kind: "cumulative", of: "a" }, expected: ["a"] },
  { operation: { kind: "present-value", of: "a", ratePerMonth: "r" }, expected: ["a", "r"] },
  { operation: { kind: "trailing-12", of: "a" }, expected: ["a"] },
];

describe("dependenciesOf", (): void => {
  for (const testCase of CASES) {
    it(`lists what a "${testCase.operation.kind}" reads`, (): void => {
      expect(dependenciesOf(testCase.operation)).toEqual(testCase.expected);
    });
  }

  it("keeps a repeated node, in order", (): void => {
    expect(dependenciesOf({ kind: "sum", terms: ["a", "a"] })).toEqual(["a", "a"]);
  });

  it("returns a copy, so changing it leaves the tree alone", (): void => {
    const operation: Operation = { kind: "sum", terms: ["a", "b"] };
    const listed: NodeId[] = dependenciesOf(operation);
    listed.push("c");

    expect(operation.terms).toEqual(["a", "b"]);
  });
});
