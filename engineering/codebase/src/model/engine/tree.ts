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

// 0 before `start`; from it on, the share of the way to 1 after a
// `months`-long ramp: month start gives 1/months, month start + months − 1
// gives 1, and it stays 1 after. A ramp of 0 months is 1 from `start` on (a
// step). How a feature reaches its users and how a new behaviour settles
// (PRD 05, R23).
export interface RampOperation {
  kind: "ramp";
  start: NodeId;
  months: NodeId;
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
  | TrailingTwelveOperation
  | RampOperation;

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
    case "ramp":
      return [operation.start, operation.months];
    default:
      return unreachableOperation(operation);
  }
}

// The same operation reading other nodes: every node id it reads goes
// through `rename`. Used to copy a tree under new names (a feature's case
// holds the product's tree twice, "without" and "with"; PRD 05, R17).
// Constants and inputs read nothing, so they come back as they were.
export function renameReads(operation: Operation, rename: (id: NodeId) => NodeId): Operation {
  switch (operation.kind) {
    case "input":
    case "constant":
      return operation;
    case "sum":
      return { kind: "sum", terms: operation.terms.map(rename) };
    case "product":
      return { kind: "product", factors: operation.factors.map(rename) };
    case "difference":
      return { kind: "difference", from: rename(operation.from), subtract: rename(operation.subtract) };
    case "quotient":
      return { kind: "quotient", dividend: rename(operation.dividend), divisor: rename(operation.divisor) };
    case "trend":
      return { kind: "trend", start: rename(operation.start), slopePerMonth: rename(operation.slopePerMonth) };
    case "compound":
      return { kind: "compound", startValue: rename(operation.startValue), rate: rename(operation.rate) };
    case "stock":
      return { kind: "stock", startValue: rename(operation.startValue), rate: rename(operation.rate), inflow: rename(operation.inflow) };
    case "switch-at":
      return { kind: "switch-at", month: rename(operation.month), before: rename(operation.before), after: rename(operation.after) };
    case "in-month":
      return { kind: "in-month", month: rename(operation.month), value: rename(operation.value) };
    case "cumulative":
      return { kind: "cumulative", of: rename(operation.of) };
    case "trailing-12":
      return { kind: "trailing-12", of: rename(operation.of) };
    case "present-value":
      return { kind: "present-value", of: rename(operation.of), ratePerMonth: rename(operation.ratePerMonth) };
    case "ramp":
      return { kind: "ramp", start: rename(operation.start), months: rename(operation.months) };
    default:
      return unreachableOperation(operation);
  }
}

// If every kind above has its case, `operation` can't be anything here, and
// TypeScript gives it the type `never`. Add an operation without a
// case, and this call stops compiling: the checker points at the switch we
// forgot. The throw only runs if bad data slips past the types at runtime.
function unreachableOperation(operation: never): never {
  throw new Error(`Unknown operation: ${JSON.stringify(operation)}`);
}
