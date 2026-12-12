import { monthlyRateFromAnnual } from "../case-value.ts";
import type { ValuationSettings } from "../case-value.ts";
import { requireWholeNumberBetween } from "../checks.ts";
import { decimalFromInteger, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { checkTree } from "../engine/check-tree.ts";
import type { CheckedTree } from "../engine/check-tree.ts";
import { evaluateTree, everyMonth, seriesOf, valueIn } from "../engine/evaluate.ts";
import type { InputValues, TreeResult } from "../engine/evaluate.ts";
import { findInputBreakEven, firstMonthAtOrAboveZero } from "../engine/results.ts";
import type { InputBreakEven } from "../engine/results.ts";
import { productInputValues, STANDARD_PRODUCT_TREE } from "../engine/standard-product-tree.ts";
import type { ProductInputs } from "../engine/standard-product-tree.ts";
import type { DriverTree, NodeId } from "../engine/tree.ts";
import { VALUATION_NODES, withValuation } from "../engine/valuation.ts";
import type { ScenarioName } from "../scenarios.ts";
import {
  composeFeatureTree,
  costEndNode,
  costFactorNode,
  costMonthNode,
  CUMULATIVE_NET_IMPACT,
  FEATURE_COSTS,
  goalFactorNode,
  goalSettleMonthsNode,
  INCREMENTAL_NET_REVENUE,
  NET_IMPACT,
  ROLLOUT_ADOPTION_MONTHS,
  ROLLOUT_LAUNCH,
} from "./feature-tree.ts";
import type { Direction, FeatureShape, ProductAnchors, SizedDriver } from "./feature-tree.ts";

// Running a feature's case (PRD 05, section R): the composed tree for each
// scenario, its payback and value, the break-even for each driver and the
// check against each driver's band. Pure (core principle 1).

export type ScenarioValues = Record<ScenarioName, Decimal>;

// Where the product's tree is hooked: the costs come off before the tax on
// profit, so the feature's losses lower the tax too (the same
// simplification as the product's model: a loss month gets a credit).
export const PRODUCT_ANCHORS: ProductAnchors = {
  activeUsers: "activeUsers",
  netRevenue: "netRevenue",
  netProfit: "netProfit",
  costsComeOffFrom: "profitBeforeTax",
  startingCustomers: "activeUsersAtStart",
  newCustomers: "newUsersPerMonth",
  fixedCosts: "fixedCostsPerMonth",
};

// The PM's rollout (R23): when it launches, months to full adoption, and
// for each driver (by its input id) months for the behaviour to settle.
export interface Rollout {
  launchMonth: number;
  adoptionMonths: number;
  settleMonths: Map<NodeId, number>;
}

export interface FeatureInputs {
  // Today's values: the same in every scenario (decision 2026-11-20).
  product: ProductInputs;
  rollout: Rollout;
  // Every goal and cost factor's three values, by node id
  // (goalFactorNode, costFactorNode).
  factors: Map<NodeId, ScenarioValues>;
  // Each monthly or one-off cost's months, by cost id: a one-off lands in
  // `from`; a monthly cost runs from `from` to `until` (null: to the end).
  costMonths: Map<string, CostMonths>;
  horizonMonths: number;
}

export interface CostMonths {
  from: number;
  until: number | null;
}

export interface FeatureMonth {
  month: number;
  incrementalNetRevenue: Decimal;
  featureCosts: Decimal;
  netImpact: Decimal;
  cumulativeNetImpact: Decimal;
}

export interface CaseValue {
  presentValue: Decimal;
  evSalesValue: Decimal;
}

export interface FeatureOutcome {
  rows: FeatureMonth[];
  paybackMonth: number | null;
  netImpactAtHorizon: Decimal;
  // DCF and EV/Sales; null until the company's valuation settings exist.
  value: CaseValue | null;
}

// The composed tree with its valuation nodes, checked: build it once per
// shape and reuse it across scenarios.
export function checkedFeatureTree(shape: FeatureShape): CheckedTree {
  const composed: DriverTree = composeFeatureTree(STANDARD_PRODUCT_TREE, shape, PRODUCT_ANCHORS);
  return checkTree(withValuation(composed, { freeCashFlow: NET_IMPACT, revenue: INCREMENTAL_NET_REVENUE }));
}

export function runFeatureCase(
  shape: FeatureShape,
  inputs: FeatureInputs,
  valuation: ValuationSettings | null,
): Record<ScenarioName, FeatureOutcome> {
  const checked: CheckedTree = checkedFeatureTree(shape);
  return {
    pessimistic: runScenario(checked, shape, inputs, "pessimistic", valuation),
    base: runScenario(checked, shape, inputs, "base", valuation),
    optimistic: runScenario(checked, shape, inputs, "optimistic", valuation),
  };
}

export function runScenario(
  checked: CheckedTree,
  shape: FeatureShape,
  inputs: FeatureInputs,
  scenario: ScenarioName,
  valuation: ValuationSettings | null,
): FeatureOutcome {
  const values: InputValues = featureInputValues(shape, inputs, scenario, valuation);
  const result: TreeResult = evaluateTree(checked, values, inputs.horizonMonths);
  const rows: FeatureMonth[] = monthsOf(result, inputs.horizonMonths);
  const cumulative: Decimal[] = seriesOf(result, CUMULATIVE_NET_IMPACT);
  return {
    rows: rows,
    paybackMonth: firstMonthAtOrAboveZero(cumulative),
    netImpactAtHorizon: valueIn(result, CUMULATIVE_NET_IMPACT, inputs.horizonMonths),
    value:
      valuation === null
        ? null
        : {
            presentValue: valueIn(result, VALUATION_NODES.presentValue, inputs.horizonMonths),
            evSalesValue: valueIn(result, VALUATION_NODES.evSalesValue, inputs.horizonMonths),
          },
  };
}

// Every input of the composed tree for one scenario: today's product
// values, the rollout, each factor's value in this scenario, the one-off
// months, and the valuation settings (zero when there are none: the value
// is then not read).
export function featureInputValues(
  shape: FeatureShape,
  inputs: FeatureInputs,
  scenario: ScenarioName,
  valuation: ValuationSettings | null,
): InputValues {
  requireWholeNumberBetween("Launch month", inputs.rollout.launchMonth, 1, inputs.horizonMonths);
  const values: InputValues = productInputValues(inputs.product);
  values.set(ROLLOUT_LAUNCH, everyMonth(decimalFromInteger(inputs.rollout.launchMonth)));
  values.set(ROLLOUT_ADOPTION_MONTHS, everyMonth(decimalFromInteger(inputs.rollout.adoptionMonths)));
  for (const driver of shape.drivers) {
    values.set(goalSettleMonthsNode(driver.input), everyMonth(decimalFromInteger(settleMonthsOf(inputs.rollout, driver.input))));
    for (const factor of driver.frame.factors) {
      setFactor(values, inputs, goalFactorNode(driver.input, factor.id), scenario);
    }
  }
  for (const cost of shape.costs) {
    for (const factor of cost.frame.factors) {
      setFactor(values, inputs, costFactorNode(cost.id, factor.id), scenario);
    }
    if (cost.kind === "one-off" || cost.kind === "monthly") {
      const months: CostMonths = costMonthsOf(inputs, cost.id);
      values.set(costMonthNode(cost.id), everyMonth(decimalFromInteger(months.from)));
      if (cost.kind === "monthly" && cost.endsEarly) {
        if (months.until === null) {
          throw new Error(`The monthly cost "${cost.id}" ends early but has no last month`);
        }
        values.set(costEndNode(cost.id), everyMonth(decimalFromInteger(months.until + 1)));
      }
    }
  }
  values.set(VALUATION_NODES.discountRate, everyMonth(valuation === null ? ZERO : monthlyRateFromAnnual(valuation.annualDiscountRate)));
  values.set(VALUATION_NODES.multiple, everyMonth(valuation === null ? ZERO : valuation.evSalesMultiple));
  return values;
}

// ---------- Break-even per driver (FR6) ----------

export type DriverBreakEven = { kind: "found"; change: Decimal } | { kind: "out-of-reach" };

// The smallest change in one driver, across the product, that pays back by
// the target month, with the case's base values for everything else. The
// driver's goal is replaced by one number (its change), whatever its frame.
// `searchUpTo` is the largest change worth trying (e.g. 1 − today for a
// retention), chosen by the caller from the driver's bounds.
export function findDriverBreakEven(
  shape: FeatureShape,
  inputs: FeatureInputs,
  driverInput: NodeId,
  targetMonth: number,
  searchUpTo: Decimal,
): DriverBreakEven {
  requireWholeNumberBetween("Target payback month", targetMonth, 1, inputs.horizonMonths);
  const searched: FeatureShape = withSingleFactor(shape, driverInput);
  const checked: CheckedTree = checkedFeatureTree(searched);
  const changeNode: NodeId = goalFactorNode(driverInput, SINGLE_FACTOR);
  const base: InputValues = featureInputValues(searched, withPlaceholder(inputs, changeNode), "base", null);
  const result: InputBreakEven = findInputBreakEven(checked, base, inputs.horizonMonths, {
    input: changeNode,
    from: ZERO,
    to: searchUpTo,
    cumulativeNode: CUMULATIVE_NET_IMPACT,
    targetMonth: targetMonth,
  });
  switch (result.kind) {
    case "found":
      return { kind: "found", change: result.value };
    case "pays-across-range":
      return { kind: "found", change: ZERO };
    case "never-pays-in-range":
      return { kind: "out-of-reach" };
    default:
      return unreachableResult(result);
  }
}

const SINGLE_FACTOR: string = "change";

function withSingleFactor(shape: FeatureShape, driverInput: NodeId): FeatureShape {
  const drivers: SizedDriver[] = [];
  let found: boolean = false;
  for (const driver of shape.drivers) {
    if (driver.input === driverInput) {
      found = true;
      drivers.push({
        input: driver.input,
        unit: driver.unit,
        direction: driver.direction,
        frame: { factors: [{ id: SINGLE_FACTOR, name: SINGLE_FACTOR, unit: driver.unit, why: "break-even" }] },
      });
    } else {
      drivers.push(driver);
    }
  }
  if (!found) {
    throw new Error(`No driver "${driverInput}" in this case`);
  }
  return { drivers: drivers, costs: shape.costs, fromZero: shape.fromZero };
}

// The searched input needs some value for featureInputValues; the search
// replaces it on every try.
function withPlaceholder(inputs: FeatureInputs, node: NodeId): FeatureInputs {
  const factors: Map<NodeId, ScenarioValues> = new Map(inputs.factors);
  factors.set(node, { pessimistic: ZERO, base: ZERO, optimistic: ZERO });
  return { product: inputs.product, rollout: inputs.rollout, factors: factors, costMonths: inputs.costMonths, horizonMonths: inputs.horizonMonths };
}

// ---------- A goal's size and the band check (FR8) ----------

// The change a goal brings to its driver once fully in place (adoption and
// transition complete): its factors multiplied, per scenario.
export function goalChange(driver: SizedDriver, factors: Map<NodeId, ScenarioValues>): ScenarioValues | null {
  const pessimistic: Decimal | null = productIn(driver, factors, "pessimistic");
  const base: Decimal | null = productIn(driver, factors, "base");
  const optimistic: Decimal | null = productIn(driver, factors, "optimistic");
  if (pessimistic === null || base === null || optimistic === null) {
    return null;
  }
  return { pessimistic: pessimistic, base: base, optimistic: optimistic };
}

// The goal's factors multiplied in one scenario, left to right as the tree
// does; null while any factor has no value.
function productIn(driver: SizedDriver, factors: Map<NodeId, ScenarioValues>, scenario: ScenarioName): Decimal | null {
  let total: Decimal | null = null;
  for (const factor of driver.frame.factors) {
    const values: ScenarioValues | undefined = factors.get(goalFactorNode(driver.input, factor.id));
    if (values === undefined) {
      return null;
    }
    total = total === null ? values[scenario] : total.times(values[scenario]);
  }
  return total;
}

export interface Band {
  low: Decimal;
  high: Decimal;
}

export type BandPlace = "inside" | "beyond";

// Where the driver lands in each scenario (today ± the goal's change), and
// whether that's past the band's favourable end: above the high end for a
// driver that goes up, below the low end for one that goes down.
export function checkAgainstBand(today: Decimal, direction: Direction, band: Band, change: ScenarioValues): Record<ScenarioName, BandPlace> {
  function place(scenarioChange: Decimal): BandPlace {
    if (direction === "up") {
      return today.plus(scenarioChange).greaterThan(band.high) ? "beyond" : "inside";
    }
    return today.minus(scenarioChange).lessThan(band.low) ? "beyond" : "inside";
  }
  return { pessimistic: place(change.pessimistic), base: place(change.base), optimistic: place(change.optimistic) };
}

// ---------- Helpers ----------

function monthsOf(result: TreeResult, horizonMonths: number): FeatureMonth[] {
  const rows: FeatureMonth[] = [];
  for (let month: number = 1; month <= horizonMonths; month++) {
    rows.push({
      month: month,
      incrementalNetRevenue: valueIn(result, INCREMENTAL_NET_REVENUE, month),
      featureCosts: valueIn(result, FEATURE_COSTS, month),
      netImpact: valueIn(result, NET_IMPACT, month),
      cumulativeNetImpact: valueIn(result, CUMULATIVE_NET_IMPACT, month),
    });
  }
  return rows;
}

function setFactor(values: InputValues, inputs: FeatureInputs, node: NodeId, scenario: ScenarioName): void {
  const scenarioValues: ScenarioValues | undefined = inputs.factors.get(node);
  if (scenarioValues === undefined) {
    throw new Error(`No values for "${node}"`);
  }
  values.set(node, everyMonth(scenarioValues[scenario]));
}

function settleMonthsOf(rollout: Rollout, driverInput: NodeId): number {
  const months: number | undefined = rollout.settleMonths.get(driverInput);
  if (months === undefined) {
    throw new Error(`No transition months for "${driverInput}"`);
  }
  return months;
}

function costMonthsOf(inputs: FeatureInputs, costId: string): CostMonths {
  const months: CostMonths | undefined = inputs.costMonths.get(costId);
  if (months === undefined) {
    throw new Error(`No months for the cost "${costId}"`);
  }
  return months;
}

function unreachableResult(result: never): never {
  throw new Error(`Unknown break-even result: ${JSON.stringify(result)}`);
}
