import { ModelInputError } from "../checks.ts";
import { ONE, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { CheckedTree } from "./check-tree.ts";
import {
  computeCompound,
  computeStock,
  computeConstant,
  computeCumulative,
  computeDifference,
  computeInMonth,
  computePresentValue,
  computeProduct,
  computeQuotient,
  computeRamp,
  computeSum,
  computeSwitchAt,
  computeTrailingTwelve,
  computeTrend,
} from "./operations.ts";
import type { ReadSeries } from "./operations.ts";
import type { NodeId, Operation, TreeNode } from "./tree.ts";

// The evaluator: runs a checked tree for months 1…H with one scenario's
// inputs. Pure (core principle 1): the same tree and inputs always give the
// same digits. Each node is computed once, in the order checkTree found, so
// every node it reads is already known.

// An input's value: the same in every month, or one value per month (a
// replay of past months, PRD 02).
export interface EveryMonthValue {
  kind: "every-month";
  value: Decimal;
}

export interface ByMonthValues {
  kind: "by-month";
  values: Decimal[];
}

export type InputValue = EveryMonthValue | ByMonthValues;

export type InputValues = Map<NodeId, InputValue>;

// Ten years, month by month: longer than any case a CFO would read.
export const MAX_HORIZON_MONTHS: number = 120;

export interface TreeResult {
  horizonMonths: number;
  // Every node's value for months 1…H; index 0 is month 1.
  series: Map<NodeId, Decimal[]>;
}

export function everyMonth(value: Decimal): EveryMonthValue {
  return { kind: "every-month", value: value };
}

export function evaluateTree(checked: CheckedTree, inputs: InputValues, horizonMonths: number): TreeResult {
  checkHorizon(horizonMonths);
  checkInputsMatchTree(checked, inputs, horizonMonths);

  const series: Map<NodeId, Decimal[]> = new Map();
  function read(id: NodeId): Decimal[] {
    return knownSeries(series, id);
  }
  for (const node of checked.order) {
    const values: Decimal[] = computeNode(node, inputs, read, horizonMonths);
    checkBound(node, values);
    series.set(node.id, values);
  }
  return { horizonMonths: horizonMonths, series: series };
}

// One node's series, for code that reads results.
export function seriesOf(result: TreeResult, id: NodeId): Decimal[] {
  return knownSeries(result.series, id);
}

// One node's value in one month (1…H).
export function valueIn(result: TreeResult, id: NodeId, month: number): Decimal {
  const value: Decimal | undefined = seriesOf(result, id)[month - 1];
  if (value === undefined) {
    throw new Error(`No month ${month} for "${id}": the horizon is ${result.horizonMonths} months`);
  }
  return value;
}

function computeNode(node: TreeNode, inputs: InputValues, read: ReadSeries, months: number): Decimal[] {
  const operation: Operation = node.operation;
  switch (operation.kind) {
    case "input":
      return inputSeries(node.id, inputs, months);
    case "constant":
      return computeConstant(operation, months);
    case "sum":
      return computeSum(operation, read, months);
    case "difference":
      return computeDifference(operation, read, months);
    case "product":
      return computeProduct(operation, read, months);
    case "quotient":
      return computeQuotient(operation, read, months);
    case "trend":
      return computeTrend(operation, read, months);
    case "compound":
      return computeCompound(operation, read, months);
    case "stock":
      return computeStock(operation, read, months);
    case "switch-at":
      return computeSwitchAt(operation, read, months);
    case "in-month":
      return computeInMonth(operation, read, months);
    case "cumulative":
      return computeCumulative(operation, read, months);
    case "present-value":
      return computePresentValue(operation, read, months);
    case "trailing-12":
      return computeTrailingTwelve(operation, read, months);
    case "ramp":
      return computeRamp(operation, read, months);
    default:
      return unreachableOperation(operation);
  }
}

function inputSeries(id: NodeId, inputs: InputValues, months: number): Decimal[] {
  const input: InputValue | undefined = inputs.get(id);
  if (input === undefined) {
    throw new ModelInputError(`Input "${id}" has no value`);
  }
  if (input.kind === "by-month") {
    return input.values.slice();
  }
  const values: Decimal[] = [];
  for (let index: number = 0; index < months; index++) {
    values.push(input.value);
  }
  return values;
}

// Every input node needs a value, every value needs an input node (a typo in
// an id would otherwise be ignored), and a by-month value needs one number
// for each month of the horizon.
function checkInputsMatchTree(checked: CheckedTree, inputs: InputValues, months: number): void {
  const inputIds: Set<NodeId> = new Set();
  for (const node of checked.order) {
    if (node.operation.kind === "input") {
      inputIds.add(node.id);
      if (!inputs.has(node.id)) {
        throw new ModelInputError(`Input "${node.id}" has no value`);
      }
    }
  }
  for (const [id, input] of inputs) {
    if (!inputIds.has(id)) {
      throw new ModelInputError(`"${id}" has a value but isn't an input of tree "${checked.tree.name}"`);
    }
    if (input.kind === "by-month" && input.values.length !== months) {
      throw new ModelInputError(`Input "${id}" has ${input.values.length} monthly values; the horizon is ${months} months`);
    }
  }
}

// Checked every month: a trend can push a rate that starts valid out of
// range later in the horizon.
function checkBound(node: TreeNode, values: Decimal[]): void {
  for (let index: number = 0; index < values.length; index++) {
    const value: Decimal | undefined = values[index];
    if (value === undefined) {
      continue;
    }
    const month: number = index + 1;
    if (node.bound === "fraction" && (value.lessThan(ZERO) || value.greaterThan(ONE))) {
      throw new ModelInputError(`"${node.id}" in month ${month} must be between 0 and 1, got ${value.toString()}`);
    }
    if (node.bound === "non-negative" && value.isNegative() && !value.isZero()) {
      throw new ModelInputError(`"${node.id}" in month ${month} can't be negative, got ${value.toString()}`);
    }
  }
}

function checkHorizon(months: number): void {
  if (!Number.isSafeInteger(months) || months < 1 || months > MAX_HORIZON_MONTHS) {
    throw new ModelInputError(`Horizon in months must be a whole number from 1 to ${MAX_HORIZON_MONTHS}, got ${months}`);
  }
}

function knownSeries(series: Map<NodeId, Decimal[]>, id: NodeId): Decimal[] {
  const values: Decimal[] | undefined = series.get(id);
  if (values === undefined) {
    // checkTree's order guarantees this never happens; if it does, it's a bug.
    throw new Error(`"${id}" was read before it was computed`);
  }
  return values;
}

function unreachableOperation(operation: never): never {
  throw new Error(`Unknown operation: ${JSON.stringify(operation)}`);
}
