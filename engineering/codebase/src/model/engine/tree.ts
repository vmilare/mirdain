// A driver tree described as data (technical decision, 2026-11-12).
//
// The P&L is a list of nodes. Each node is either an input (an assumption,
// with a value per scenario) or one operation over other nodes, picked from
// a small, fixed set that is unit-tested once. A company's profile can
// rearrange, rename and add nodes; it can never add an operation. That keeps
// every number on a tested path (core principle 1).
//
// This file only describes the shape. check-tree.ts checks a tree and finds
// the order to compute it in; the evaluator (U2) computes it.

export type NodeId = string;

// Shown on screens; the engine never converts between units.
export type NodeUnit = "brl" | "customers" | "rate" | "month" | "count" | "multiple";

// Checked every month by the evaluator: a trend can push a rate that starts
// valid out of range later in the horizon.
export type NodeBound = "none" | "fraction" | "non-negative";

// ---------- The operations: one interface per kind ----------

export interface InputOperation {
  kind: "input";
}

// A fixed number, written as text so it's never a float (core principle 5).
export interface ConstantOperation {
  kind: "constant";
  value: string;
}

export interface SumOperation {
  kind: "sum";
  terms: NodeId[];
}

export interface DifferenceOperation {
  kind: "difference";
  from: NodeId;
  subtract: NodeId;
}

// Multiplied left to right. The order matters in the last digits, because
// rounded arithmetic isn't associative (2026-10-29 log, section 30).
export interface ProductOperation {
  kind: "product";
  factors: NodeId[];
}

export interface QuotientOperation {
  kind: "quotient";
  dividend: NodeId;
  divisor: NodeId;
}

// start + slope × (month − 1): month 1 uses the starting value.
export interface TrendOperation {
  kind: "trend";
  start: NodeId;
  slopePerMonth: NodeId;
}

// A stock that changes by a rate each month: last month's value × this
// month's rate, starting from startValue.
export interface CompoundOperation {
  kind: "compound";
  startValue: NodeId;
  rate: NodeId;
}

// A stock that keeps a share of itself each month and gains an inflow:
// last month's value × this month's rate + this month's inflow, starting
// from startValue. A product's customers: those who stay, plus new ones
// (PRD 04).
export interface StockOperation {
  kind: "stock";
  startValue: NodeId;
  rate: NodeId;
  inflow: NodeId;
}

// `before` until `month`, `after` from `month` on.
export interface SwitchAtOperation {
  kind: "switch-at";
  month: NodeId;
  before: NodeId;
  after: NodeId;
}

// `value` in one month, zero in every other.
export interface InMonthOperation {
  kind: "in-month";
  month: NodeId;
  value: NodeId;
}

export interface CumulativeOperation {
  kind: "cumulative";
  of: NodeId;
}

// Running total of each month's value ÷ (1 + rate)^month.
export interface PresentValueOperation {
  kind: "present-value";
  of: NodeId;
  ratePerMonth: NodeId;
}

// Sum of the last 12 months (fewer at the start of the horizon).
export interface TrailingTwelveOperation {
  kind: "trailing-12";
  of: NodeId;
}

export type Operation =
  | InputOperation
  | ConstantOperation
  | SumOperation
  | DifferenceOperation
  | ProductOperation
  | QuotientOperation
  | TrendOperation
  | CompoundOperation
  | StockOperation
  | SwitchAtOperation
  | InMonthOperation
  | CumulativeOperation
  | PresentValueOperation
  | TrailingTwelveOperation;

export type OperationKind = Operation["kind"];

// ---------- Nodes and trees ----------

export interface TreeNode {
  id: NodeId;
  unit: NodeUnit;
  bound: NodeBound;
  operation: Operation;
}

export interface DriverTree {
  name: string;
  nodes: TreeNode[];
}

// The nodes an operation reads, in the order its fields list them.
// A node can appear twice (sum of a and a); callers that need each node
// once remove the repeats themselves.
export function dependenciesOf(operation: Operation): NodeId[] {
  switch (operation.kind) {
    case "input":
    case "constant":
      return [];
    // A copy, so a caller can't change the tree by changing the list.
    case "sum":
      return operation.terms.slice();
    case "product":
      return operation.factors.slice();
    case "difference":
      return [operation.from, operation.subtract];
    case "quotient":
      return [operation.dividend, operation.divisor];
    case "trend":
      return [operation.start, operation.slopePerMonth];
    case "compound":
      return [operation.startValue, operation.rate];
    case "stock":
      return [operation.startValue, operation.rate, operation.inflow];
    case "switch-at":
      return [operation.month, operation.before, operation.after];
    case "in-month":
      return [operation.month, operation.value];
    case "cumulative":
    case "trailing-12":
      return [operation.of];
    case "present-value":
      return [operation.of, operation.ratePerMonth];
    default:
      return unreachableOperation(operation);
  }
}

// If every kind above has its case, `operation` can't be anything here, and
// TypeScript gives it the type `never`. Add a fourteenth operation without a
// case, and this call stops compiling: the checker points at the switch we
// forgot. The throw only runs if bad data slips past the types at runtime.
function unreachableOperation(operation: never): never {
  throw new Error(`Unknown operation: ${JSON.stringify(operation)}`);
}
