import { decimalFromString, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { CheckedTree } from "./check-tree.ts";
import { evaluateTree, everyMonth, seriesOf, valueIn } from "./evaluate.ts";
import type { InputValues, TreeResult } from "./evaluate.ts";
import { dependenciesOf } from "./tree.ts";
import type { NodeId, TreeNode } from "./tree.ts";

// Results that work on any tree and any node (PRD 04: break-even for every
// lever, and the levers ranked by how much they move the result).

// ---------- Payback ----------

// The first month in which a cumulative series is zero or more: everything
// spent so far has been earned back. null when it never happens within the
// horizon; that's an answer ("doesn't pay back"), not a missing value.
export function firstMonthAtOrAboveZero(cumulative: Decimal[]): number | null {
  for (let index: number = 0; index < cumulative.length; index++) {
    const value: Decimal | undefined = cumulative[index];
    if (value !== undefined && value.greaterThanOrEqualTo(ZERO)) {
      return index + 1;
    }
  }
  return null;
}

// ---------- Break-even for any input ----------

export interface BreakEvenSearch {
  // The input to move, and the two ends of the range to search.
  input: NodeId;
  from: Decimal;
  to: Decimal;
  // A cumulative node (e.g. cumulative net impact) and the month by which it
  // must reach zero.
  cumulativeNode: NodeId;
  targetMonth: number;
}

export interface BreakEvenAt {
  kind: "found";
  // Pays back by the target month; any value a hair further toward the
  // failing end (beyond the search's precision) doesn't.
  value: Decimal;
}

export interface PaysAcrossRange {
  kind: "pays-across-range";
}

export interface NeverPaysInRange {
  kind: "never-pays-in-range";
}

export type InputBreakEven = BreakEvenAt | PaysAcrossRange | NeverPaysInRange;

export const BISECTION_STEPS: number = 50;

// Bisection: try the middle of the range, keep the half where the answer
// flips from "doesn't pay back" to "pays back", repeat a fixed number of
// times (deterministic, core principle 1). It works when the result moves
// one way only across the range; callers make sure of that.
// Either end can be the paying one: a price pays back when high, a cost
// when low.
export function findInputBreakEven(
  checked: CheckedTree,
  inputs: InputValues,
  horizonMonths: number,
  search: BreakEvenSearch,
): InputBreakEven {
  function paysBack(value: Decimal): boolean {
    const result: TreeResult = evaluateTree(checked, withInput(inputs, search.input, value), horizonMonths);
    const month: number | null = firstMonthAtOrAboveZero(seriesOf(result, search.cumulativeNode));
    return month !== null && month <= search.targetMonth;
  }

  const fromPays: boolean = paysBack(search.from);
  const toPays: boolean = paysBack(search.to);
  if (fromPays && toPays) {
    return { kind: "pays-across-range" };
  }
  if (!fromPays && !toPays) {
    return { kind: "never-pays-in-range" };
  }
  const failing: Decimal = fromPays ? search.to : search.from;
  const paying: Decimal = fromPays ? search.from : search.to;
  return { kind: "found", value: bisect(failing, paying, paysBack) };
}

export function bisect(failing: Decimal, paying: Decimal, paysBack: (value: Decimal) => boolean): Decimal {
  const two: Decimal = decimalFromString("2");
  let notEnough: Decimal = failing;
  let enough: Decimal = paying;
  for (let step: number = 0; step < BISECTION_STEPS; step++) {
    const middle: Decimal = notEnough.plus(enough).dividedBy(two);
    if (paysBack(middle)) {
      enough = middle;
    } else {
      notEnough = middle;
    }
  }
  return enough;
}

// ---------- What moves the result most ----------

export interface InputRange {
  input: NodeId;
  low: Decimal;
  high: Decimal;
}

export interface InputSwing {
  input: NodeId;
  resultAtLow: Decimal;
  resultAtHigh: Decimal;
  // resultAtHigh − resultAtLow: negative when a higher value hurts (a cost).
  swing: Decimal;
}

// Each input moved from its low to its high value, every other input held at
// its base value; the result read at one node and month. Sorted by the size
// of the swing, largest first; ties keep the order the ranges were given in.
export function rankInputsBySwing(
  checked: CheckedTree,
  baseInputs: InputValues,
  horizonMonths: number,
  ranges: InputRange[],
  resultNode: NodeId,
  resultMonth: number,
): InputSwing[] {
  const swings: InputSwing[] = [];
  for (const range of ranges) {
    const atLow: Decimal = resultWith(checked, baseInputs, horizonMonths, range.input, range.low, resultNode, resultMonth);
    const atHigh: Decimal = resultWith(checked, baseInputs, horizonMonths, range.input, range.high, resultNode, resultMonth);
    swings.push({ input: range.input, resultAtLow: atLow, resultAtHigh: atHigh, swing: atHigh.minus(atLow) });
  }
  // A compare function returns a negative number to put `a` first, positive
  // to put `b` first, zero to keep their order. Here: bigger swing first.
  swings.sort((a: InputSwing, b: InputSwing): number => b.swing.abs().comparedTo(a.swing.abs()));
  return swings;
}

function resultWith(
  checked: CheckedTree,
  baseInputs: InputValues,
  horizonMonths: number,
  input: NodeId,
  value: Decimal,
  resultNode: NodeId,
  resultMonth: number,
): Decimal {
  const result: TreeResult = evaluateTree(checked, withInput(baseInputs, input, value), horizonMonths);
  return valueIn(result, resultNode, resultMonth);
}

// ---------- Which inputs can move a result ----------

// The inputs a node reads, directly or through other nodes (founder,
// 2026-12-02). Read from the tree's structure, not from the numbers: an
// input outside this set can never move the node, whatever its value, so a
// chart of the node shows only these. (A swing of zero could also mean a
// range with equal ends.)
export function inputsFeeding(checked: CheckedTree, node: NodeId): Set<NodeId> {
  const byId: Map<NodeId, TreeNode> = new Map<NodeId, TreeNode>();
  for (const item of checked.tree.nodes) {
    byId.set(item.id, item);
  }
  const inputs: Set<NodeId> = new Set<NodeId>();
  const seen: Set<NodeId> = new Set<NodeId>();
  const waiting: NodeId[] = [node];
  while (waiting.length > 0) {
    const id: NodeId | undefined = waiting.pop();
    const current: TreeNode | undefined = id === undefined ? undefined : byId.get(id);
    if (current === undefined || seen.has(current.id)) {
      continue;
    }
    seen.add(current.id);
    if (current.operation.kind === "input") {
      inputs.add(current.id);
    }
    for (const read of dependenciesOf(current.operation)) {
      waiting.push(read);
    }
  }
  return inputs;
}

// A copy of the inputs with one value replaced; the original is untouched.
export function withInput(inputs: InputValues, id: NodeId, value: Decimal): InputValues {
  const copy: InputValues = new Map(inputs);
  copy.set(id, everyMonth(value));
  return copy;
}
