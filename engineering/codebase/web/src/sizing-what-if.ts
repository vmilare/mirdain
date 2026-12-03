import type { ScenarioValues } from "../../src/domain/assumption.ts";
import { decimalFromString } from "../../src/model/decimal.ts";
import type { ProductInputs } from "../../src/model/engine/standard-product-tree.ts";
import type { NodeId } from "../../src/model/engine/tree.ts";
import type { ScenarioName } from "../../src/model/scenarios.ts";
import { runFeatureCase } from "../../src/model/sizing/feature-case.ts";
import type { FeatureInputs, FeatureOutcome } from "../../src/model/sizing/feature-case.ts";
import { costFactorNode, goalFactorNode } from "../../src/model/sizing/feature-tree.ts";
import type { CostLine, FeatureShape, SizedDriver } from "../../src/model/sizing/feature-tree.ts";
import type { CostView, DriverSizingView, FactorView, SizingView } from "../../src/service/sizing-service.ts";
import type { Wire } from "./wire.ts";

// Live what-if for value sizing (PRD 05, R5): the same tested model the
// server runs, composed and run here on the saved values with the ones the
// PM is typing on top. Nothing is saved; every number is the model's
// (core principle 1).

// Values being typed, not yet kept, by the factor's node id
// (goalFactorNode / costFactorNode), in the model's units.
export type SizingExplored = Map<NodeId, Wire<ScenarioValues>>;

// Null while the case can't run (no rollout, a value missing).
export function runSizingWhatIf(view: Wire<SizingView>, explored: SizingExplored): Record<ScenarioName, FeatureOutcome> | null {
  if (view.rollout === null || view.product === null) {
    return null;
  }
  const factors: Map<NodeId, ScenarioValues> = new Map<NodeId, ScenarioValues>();
  const drivers: SizedDriver[] = [];
  const settle: Map<NodeId, number> = new Map<NodeId, number>();
  for (const driver of view.drivers) {
    if (driver.goal.settleMonths === null || !collect(driver.factors, (id: string): NodeId => goalFactorNode(driver.lever, id), explored, factors)) {
      return null;
    }
    drivers.push(sizedDriver(driver));
    settle.set(driver.lever, driver.goal.settleMonths);
  }
  const costs: CostLine[] = [];
  const oneOffMonths: Map<string, number> = new Map<string, number>();
  for (const cost of view.costs) {
    if (!collect(cost.factors, (id: string): NodeId => costFactorNode(cost.line.id, id), explored, factors)) {
      return null;
    }
    costs.push(costLine(cost));
    if (cost.line.month !== null) {
      oneOffMonths.set(cost.line.id, cost.line.month);
    }
  }
  const shape: FeatureShape = { drivers: drivers, costs: costs };
  const inputs: FeatureInputs = {
    product: productOf(view.product),
    rollout: { launchMonth: view.rollout.launchMonth, adoptionMonths: view.rollout.adoptionMonths, settleMonths: settle },
    factors: factors,
    oneOffMonths: oneOffMonths,
    horizonMonths: view.horizonMonths,
  };
  try {
    return runFeatureCase(shape, inputs, null);
  } catch (error: unknown) {
    // A value typed half-way can push a rate past 100%: no result until
    // it's a number the model accepts.
    return null;
  }
}

// Each factor's values (typed ones first) into `factors`; false if any is
// missing.
function collect(views: Wire<FactorView>[], nodeOf: (factorId: string) => NodeId, explored: SizingExplored, factors: Map<NodeId, ScenarioValues>): boolean {
  for (const view of views) {
    const node: NodeId = nodeOf(view.factor.id);
    const values: Wire<ScenarioValues> | undefined = explored.get(node) ?? view.current?.values;
    if (values === undefined) {
      return false;
    }
    factors.set(node, {
      pessimistic: decimalFromString(values.pessimistic),
      base: decimalFromString(values.base),
      optimistic: decimalFromString(values.optimistic),
    });
  }
  return true;
}

function sizedDriver(driver: Wire<DriverSizingView>): SizedDriver {
  return { input: driver.lever, unit: driver.unit, direction: driver.direction, frame: driver.goal.frame };
}

function costLine(cost: Wire<CostView>): CostLine {
  return { id: cost.line.id, kind: cost.line.kind, frame: cost.line.frame };
}

// Spelled out field by field: the browser gets text, the model needs
// exact decimals.
function productOf(product: Wire<ProductInputs>): ProductInputs {
  return {
    activeUsersAtStart: decimalFromString(product.activeUsersAtStart),
    monthlyRetention: decimalFromString(product.monthlyRetention),
    retentionTrendPerMonth: decimalFromString(product.retentionTrendPerMonth),
    newUsersPerMonth: decimalFromString(product.newUsersPerMonth),
    averageBalancePerUser: decimalFromString(product.averageBalancePerUser),
    monthlyYieldKeptOnBalances: decimalFromString(product.monthlyYieldKeptOnBalances),
    cardSpendPerUser: decimalFromString(product.cardSpendPerUser),
    interchangeRate: decimalFromString(product.interchangeRate),
    costToServePerUser: decimalFromString(product.costToServePerUser),
    customerAcquisitionCost: decimalFromString(product.customerAcquisitionCost),
    revenueTaxRate: decimalFromString(product.revenueTaxRate),
    fixedCostsPerMonth: decimalFromString(product.fixedCostsPerMonth),
    incomeTaxRate: decimalFromString(product.incomeTaxRate),
  };
}
