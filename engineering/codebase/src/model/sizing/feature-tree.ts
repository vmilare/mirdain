import type { DriverTree, NodeBound, NodeId, NodeUnit, Operation, TreeNode } from "../engine/tree.ts";
import { renameReads } from "../engine/tree.ts";
import type { FactorUnit, Frame } from "./frame.ts";

// A feature's case as a driver tree, composed from the product's tree as
// data (PRD 05, section R; tech spec 261202-value-goals, FR2). Nothing here
// computes: it writes the tree the engine then runs.
//
// The tree holds the product twice, sharing its inputs (today's values):
// - "without": the product as it is;
// - "with": each driver the feature moves becomes today's value ± its goal,
//   month by month: (the goal's factors multiplied) × adoption so far ×
//   the behaviour's transition so far. The feature's costs come off before
//   the tax on profit.
// The result is with's net profit minus without's: the feature's effect on
// the product's bottom line, new users, acquisition and tax included.

export type Direction = "up" | "down";

export interface SizedDriver {
  // The product tree's input this driver is, e.g. "monthlyRetention".
  input: NodeId;
  unit: FactorUnit;
  direction: Direction;
  frame: Frame;
}

export type CostKind = "per-customer" | "monthly" | "one-off";

// A cost of the feature. Per customer: the frame (BRL a month for each
// customer, e.g. share using it × conversations × cost per conversation) ×
// the product's active customers × adoption so far. Monthly: the frame
// every month from its first month, until its last if it has one (a squad
// that builds for six months: people × dedication × hours × cost per hour,
// months 1 to 6). One-off: the frame once, in its own month.
export interface CostLine {
  id: string;
  kind: CostKind;
  frame: Frame;
  // A monthly cost that stops before the case ends; its last month is an
  // input (FeatureInputs.costMonths).
  endsEarly: boolean;
}

// A stored cost line as the model reads it: a monthly cost "ends early"
// when its last month comes before the case's last.
export function costLineOf(line: { id: string; kind: CostKind; frame: Frame; endMonth: number | null }, horizonMonths: number): CostLine {
  return {
    id: line.id,
    kind: line.kind,
    frame: line.frame,
    endsEarly: line.kind === "monthly" && line.endMonth !== null && line.endMonth < horizonMonths,
  };
}

export interface FeatureShape {
  drivers: SizedDriver[];
  costs: CostLine[];
  // A new product's launch case (PRD 08, R2): the product isn't sold yet,
  // so "without" is nothing (no customers, no costs) and "with" is the
  // product's launch plan, its new customers ramping up with the rollout
  // and its fixed costs starting at launch.
  fromZero: boolean;
}

// The product tree's nodes the composition hooks into.
export interface ProductAnchors {
  activeUsers: NodeId;
  netRevenue: NodeId;
  netProfit: NodeId;
  // Where the feature's costs come off: before the tax on profit.
  costsComeOffFrom: NodeId;
  // For a launch from zero: the inputs that make a product exist. In
  // "without" they read zero; in "with", the first two follow the plan
  // from launch (new customers × adoption, fixed costs from the launch
  // month) and the customers at the start stay the plan's (zero).
  startingCustomers: NodeId;
  newCustomers: NodeId;
  fixedCosts: NodeId;
}

// ---------- Node ids ----------
// Template strings build the ids, so the service, the browser and the
// tests all name the same node the same way.

export const ROLLOUT_LAUNCH: NodeId = "rollout.launchMonth";
export const ROLLOUT_ADOPTION_MONTHS: NodeId = "rollout.adoptionMonths";
export const ROLLOUT_ADOPTION: NodeId = "rollout.adoption";
export const FEATURE_COSTS: NodeId = "feature.costs";
export const NET_IMPACT: NodeId = "netImpact";
export const CUMULATIVE_NET_IMPACT: NodeId = "cumulativeNetImpact";
export const INCREMENTAL_NET_REVENUE: NodeId = "incrementalNetRevenue";

export function withNode(id: NodeId): NodeId {
  return `with.${id}`;
}

export function withoutNode(id: NodeId): NodeId {
  return `without.${id}`;
}

export function goalFactorNode(driverInput: NodeId, factorId: string): NodeId {
  return `goal.${driverInput}.${factorId}`;
}

export function goalSettleMonthsNode(driverInput: NodeId): NodeId {
  return `goal.${driverInput}.$settleMonths`;
}

// Internal nodes end in "$…", which a factor id (letters and digits) can
// never be, so a frame's factors can't collide with them.
export function goalChangeNode(driverInput: NodeId): NodeId {
  return `goal.${driverInput}.$applied`;
}

export function costFactorNode(costId: string, factorId: string): NodeId {
  return `cost.${costId}.${factorId}`;
}

export function costMonthNode(costId: string): NodeId {
  return `cost.${costId}.$month`;
}

// The month after a monthly cost's last one.
export function costEndNode(costId: string): NodeId {
  return `cost.${costId}.$afterLast`;
}

function costNode(costId: string): NodeId {
  return `cost.${costId}`;
}

// ---------- Composition ----------

export function composeFeatureTree(product: DriverTree, shape: FeatureShape, anchors: ProductAnchors): DriverTree {
  const driven: Map<NodeId, SizedDriver> = new Map<NodeId, SizedDriver>();
  for (const driver of shape.drivers) {
    driven.set(driver.input, driver);
  }
  const inputs: Set<NodeId> = productInputs(product);
  const nodes: TreeNode[] = [];
  // Today's values, shared by both worlds.
  for (const node of product.nodes) {
    if (inputs.has(node.id)) {
      nodes.push(node);
    }
  }
  const withoutReads: Map<NodeId, NodeId> = new Map<NodeId, NodeId>();
  const withReads: Map<NodeId, NodeId> = new Map<NodeId, NodeId>();
  if (shape.fromZero) {
    pushAll(nodes, zeroNodes(product, anchors, withoutReads));
  }
  pushAll(nodes, copyWorld(product, inputs, "without", new Set<NodeId>(), anchors, withoutReads));
  pushAll(nodes, rolloutNodes());
  for (const driver of shape.drivers) {
    pushAll(nodes, driverNodes(driver, boundOf(product, driver.input), unitOf(product, driver.input)));
  }
  if (shape.fromZero) {
    pushAll(nodes, launchNodes(product, anchors, driven, withReads));
  }
  pushAll(nodes, costNodes(shape.costs, anchors));
  pushAll(nodes, copyWorld(product, inputs, "with", new Set<NodeId>(driven.keys()), anchors, withReads));
  pushAll(nodes, costsComeOff(anchors));
  pushAll(nodes, resultNodes(anchors));
  return { name: `${product.name}-feature`, nodes: nodes };
}

// Launch month and months to full adoption: the PM's rollout (R23).
function rolloutNodes(): TreeNode[] {
  return [
    inputNode(ROLLOUT_LAUNCH, "month", "none"),
    inputNode(ROLLOUT_ADOPTION_MONTHS, "count", "non-negative"),
    formulaNode(ROLLOUT_ADOPTION, "rate", { kind: "ramp", start: ROLLOUT_LAUNCH, months: ROLLOUT_ADOPTION_MONTHS }, "fraction"),
  ];
}

// The goal's factors, their product, and the change as it builds up:
// × adoption so far × this behaviour's transition so far.
function driverNodes(driver: SizedDriver, bound: NodeBound, unit: NodeUnit): TreeNode[] {
  const nodes: TreeNode[] = [];
  const factorIds: NodeId[] = [];
  for (const factor of driver.frame.factors) {
    const id: NodeId = goalFactorNode(driver.input, factor.id);
    nodes.push(inputNode(id, factorNodeUnit(factor.unit), "none"));
    factorIds.push(id);
  }
  const settle: NodeId = goalSettleMonthsNode(driver.input);
  const transition: NodeId = `goal.${driver.input}.$transition`;
  const target: NodeId = `goal.${driver.input}.$target`;
  nodes.push(inputNode(settle, "count", "non-negative"));
  nodes.push(formulaNode(transition, "rate", { kind: "ramp", start: ROLLOUT_LAUNCH, months: settle }, "fraction"));
  nodes.push(formulaNode(target, unit, { kind: "product", factors: factorIds }));
  nodes.push(formulaNode(goalChangeNode(driver.input), unit, { kind: "product", factors: [target, ROLLOUT_ADOPTION, transition] }));
  // The driver in the "with" world keeps the product input's bound: a
  // retention pushed past 100% fails loudly.
  const moved: Operation =
    driver.direction === "up"
      ? { kind: "sum", terms: [driver.input, goalChangeNode(driver.input)] }
      : { kind: "difference", from: driver.input, subtract: goalChangeNode(driver.input) };
  nodes.push(formulaNode(withNode(driver.input), unit, moved, bound));
  return nodes;
}

function costNodes(costs: CostLine[], anchors: ProductAnchors): TreeNode[] {
  const nodes: TreeNode[] = [];
  const lines: NodeId[] = [];
  for (const cost of costs) {
    const factorIds: NodeId[] = [];
    for (const factor of cost.frame.factors) {
      const id: NodeId = costFactorNode(cost.id, factor.id);
      nodes.push(inputNode(id, factorNodeUnit(factor.unit), "none"));
      factorIds.push(id);
    }
    const amount: NodeId = `cost.${cost.id}.$amount`;
    nodes.push(formulaNode(amount, "brl", { kind: "product", factors: factorIds }));
    pushAll(nodes, costLineNodes(cost, amount, anchors));
    lines.push(costNode(cost.id));
  }
  if (lines.length === 0) {
    nodes.push(formulaNode(FEATURE_COSTS, "brl", { kind: "constant", value: "0" }));
  } else {
    nodes.push(formulaNode(FEATURE_COSTS, "brl", { kind: "sum", terms: lines }));
  }
  return nodes;
}

function costLineNodes(cost: CostLine, amount: NodeId, anchors: ProductAnchors): TreeNode[] {
  switch (cost.kind) {
    case "per-customer":
      return [formulaNode(costNode(cost.id), "brl", { kind: "product", factors: [amount, withNode(anchors.activeUsers), ROLLOUT_ADOPTION] })];
    case "monthly":
      return monthlyNodes(cost, amount);
    case "one-off":
      return [
        inputNode(costMonthNode(cost.id), "month", "none"),
        formulaNode(costNode(cost.id), "brl", { kind: "in-month", month: costMonthNode(cost.id), value: amount }),
      ];
    default:
      return unreachableKind(cost.kind);
  }
}

// The amount from its first month on (0 before), and 0 again after its last
// month when it ends early.
function monthlyNodes(cost: CostLine, amount: NodeId): TreeNode[] {
  const zero: NodeId = `cost.${cost.id}.$zero`;
  const one: NodeId = `cost.${cost.id}.$one`;
  const started: NodeId = `cost.${cost.id}.$started`;
  const nodes: TreeNode[] = [
    formulaNode(zero, "count", { kind: "constant", value: "0" }),
    formulaNode(one, "count", { kind: "constant", value: "1" }),
    inputNode(costMonthNode(cost.id), "month", "none"),
    formulaNode(started, "count", { kind: "switch-at", month: costMonthNode(cost.id), before: zero, after: one }),
  ];
  const factors: NodeId[] = [amount, started];
  if (cost.endsEarly) {
    const running: NodeId = `cost.${cost.id}.$running`;
    nodes.push(inputNode(costEndNode(cost.id), "month", "none"));
    nodes.push(formulaNode(running, "count", { kind: "switch-at", month: costEndNode(cost.id), before: one, after: zero }));
    factors.push(running);
  }
  nodes.push(formulaNode(costNode(cost.id), "brl", { kind: "product", factors: factors }));
  return nodes;
}

// with's node that the costs come off becomes "…beforeFeature", and a new
// node of the old name subtracts the costs, so everything downstream (the
// tax on profit, net profit) reads the figure after them.
function costsComeOff(anchors: ProductAnchors): TreeNode[] {
  return [
    formulaNode(withNode(anchors.costsComeOffFrom), "brl", {
      kind: "difference",
      from: withNode(`${anchors.costsComeOffFrom}.beforeFeature`),
      subtract: FEATURE_COSTS,
    }),
  ];
}

function resultNodes(anchors: ProductAnchors): TreeNode[] {
  return [
    formulaNode(NET_IMPACT, "brl", { kind: "difference", from: withNode(anchors.netProfit), subtract: withoutNode(anchors.netProfit) }),
    formulaNode(CUMULATIVE_NET_IMPACT, "brl", { kind: "cumulative", of: NET_IMPACT }),
    formulaNode(INCREMENTAL_NET_REVENUE, "brl", {
      kind: "difference",
      from: withNode(anchors.netRevenue),
      subtract: withoutNode(anchors.netRevenue),
    }),
  ];
}

// A launch from zero, "without": the product doesn't exist, so the inputs
// that make it exist read zero. Everything else follows from them: no
// customers, so no revenue and no per-customer costs.
function zeroNodes(product: DriverTree, anchors: ProductAnchors, reads: Map<NodeId, NodeId>): TreeNode[] {
  const nodes: TreeNode[] = [];
  for (const id of [anchors.startingCustomers, anchors.newCustomers, anchors.fixedCosts]) {
    const zero: NodeId = `launch.${id}.$zero`;
    nodes.push(formulaNode(zero, unitOf(product, id), { kind: "constant", value: "0" }, boundOf(product, id)));
    reads.set(id, zero);
  }
  return nodes;
}

export const LAUNCHED: NodeId = "launch.$launched";

// A launch from zero, "with": the plan's new customers (moved by a goal
// when the PM sized one) × adoption so far, and its fixed costs from the
// launch month on (a ramp of 0 months is 1 from its start).
function launchNodes(product: DriverTree, anchors: ProductAnchors, driven: Map<NodeId, SizedDriver>, reads: Map<NodeId, NodeId>): TreeNode[] {
  const noMonths: NodeId = "launch.$noMonths";
  const nodes: TreeNode[] = [
    formulaNode(noMonths, "count", { kind: "constant", value: "0" }, "non-negative"),
    formulaNode(LAUNCHED, "rate", { kind: "ramp", start: ROLLOUT_LAUNCH, months: noMonths }, "fraction"),
  ];
  const ramps: [NodeId, NodeId][] = [
    [anchors.newCustomers, ROLLOUT_ADOPTION],
    [anchors.fixedCosts, LAUNCHED],
  ];
  for (const [id, ramp] of ramps) {
    const planned: NodeId = driven.has(id) ? withNode(id) : id;
    const launched: NodeId = `launch.${id}`;
    nodes.push(formulaNode(launched, unitOf(product, id), { kind: "product", factors: [planned, ramp] }, boundOf(product, id)));
    reads.set(id, launched);
  }
  return nodes;
}

// The product's formulas under a prefix. Inputs stay shared, except the
// driven ones, which "with" reads from its own moved node, and those a
// launch from zero redirects (`reads`).
function copyWorld(
  product: DriverTree,
  inputs: Set<NodeId>,
  world: "with" | "without",
  driven: Set<NodeId>,
  anchors: ProductAnchors,
  reads: Map<NodeId, NodeId>,
): TreeNode[] {
  function rename(id: NodeId): NodeId {
    const redirected: NodeId | undefined = reads.get(id);
    if (redirected !== undefined) {
      return redirected;
    }
    if (driven.has(id)) {
      return withNode(id);
    }
    if (inputs.has(id)) {
      return id;
    }
    return `${world}.${id}`;
  }
  const nodes: TreeNode[] = [];
  for (const node of product.nodes) {
    if (inputs.has(node.id)) {
      continue;
    }
    nodes.push({ id: `${world}.${node.id}`, unit: node.unit, bound: node.bound, operation: renameReads(node.operation, rename) });
  }
  if (world === "with") {
    return renameCostAnchor(nodes, anchors);
  }
  return nodes;
}

// In "with", the node the costs come off is renamed "…beforeFeature"; the
// node of its old name is added by costsComeOff. Nodes reading it keep
// reading the old name, so they get the figure after the costs.
function renameCostAnchor(nodes: TreeNode[], anchors: ProductAnchors): TreeNode[] {
  const anchor: NodeId = withNode(anchors.costsComeOffFrom);
  const renamed: TreeNode[] = [];
  for (const node of nodes) {
    if (node.id === anchor) {
      renamed.push({ id: withNode(`${anchors.costsComeOffFrom}.beforeFeature`), unit: node.unit, bound: node.bound, operation: node.operation });
    } else {
      renamed.push(node);
    }
  }
  return renamed;
}

function productInputs(product: DriverTree): Set<NodeId> {
  const inputs: Set<NodeId> = new Set<NodeId>();
  for (const node of product.nodes) {
    if (node.operation.kind === "input") {
      inputs.add(node.id);
    }
  }
  return inputs;
}

function boundOf(product: DriverTree, id: NodeId): NodeBound {
  return requireNode(product, id).bound;
}

function unitOf(product: DriverTree, id: NodeId): NodeUnit {
  return requireNode(product, id).unit;
}

function requireNode(product: DriverTree, id: NodeId): TreeNode {
  for (const node of product.nodes) {
    if (node.id === id) {
      return node;
    }
  }
  throw new Error(`The product's tree has no node "${id}"`);
}

// A factor's unit as the engine labels it (labels only: the engine never
// converts).
function factorNodeUnit(unit: FactorUnit): NodeUnit {
  switch (unit) {
    case "share":
    case "rate":
      return "rate";
    case "count":
      return "count";
    case "brl":
      return "brl";
    case "customers":
      return "customers";
    default:
      return unreachableKind(unit);
  }
}

function inputNode(id: NodeId, unit: NodeUnit, bound: NodeBound): TreeNode {
  return { id: id, unit: unit, bound: bound, operation: { kind: "input" } };
}

function formulaNode(id: NodeId, unit: NodeUnit, operation: Operation, bound: NodeBound = "none"): TreeNode {
  return { id: id, unit: unit, bound: bound, operation: operation };
}

function pushAll(target: TreeNode[], items: TreeNode[]): void {
  for (const item of items) {
    target.push(item);
  }
}

function unreachableKind(kind: never): never {
  throw new Error(`Unknown kind: ${JSON.stringify(kind)}`);
}
