import { describe, expect, it } from "vitest";
import { decimalFromString, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { CheckedTree } from "../engine/check-tree.ts";
import { evaluateTree, seriesOf, valueIn } from "../engine/evaluate.ts";
import type { TreeResult } from "../engine/evaluate.ts";
import { CHECKED_PRODUCT_TREE, productInputValues } from "../engine/standard-product-tree.ts";
import type { ProductInputs } from "../engine/standard-product-tree.ts";
import type { NodeId } from "../engine/tree.ts";
import type { ScenarioName } from "../scenarios.ts";
import {
  checkAgainstBand,
  checkedFeatureTree,
  featureInputValues,
  findDriverBreakEven,
  goalChange,
  runFeatureCase,
} from "./feature-case.ts";
import type { CostMonths, DriverBreakEven, FeatureInputs, FeatureOutcome, ScenarioValues } from "./feature-case.ts";
import { costFactorNode, goalFactorNode, NET_IMPACT, withNode } from "./feature-tree.ts";
import type { CostLine, FeatureShape, SizedDriver } from "./feature-tree.ts";
import { defaultDriverFrame } from "./frame.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

function same(text: string): ScenarioValues {
  return { pessimistic: d(text), base: d(text), optimistic: d(text) };
}

function taruma(): ProductInputs {
  return {
    activeUsersAtStart: d("4000000"),
    monthlyRetention: d("0.985"),
    retentionTrendPerMonth: d("0"),
    newUsersPerMonth: d("101000"),
    averageBalancePerUser: d("2000"),
    monthlyYieldKeptOnBalances: d("0.007"),
    cardSpendPerUser: d("1200"),
    interchangeRate: d("0.007"),
    costToServePerUser: d("4.8"),
    customerAcquisitionCost: d("53"),
    revenueTaxRate: d("0.1125"),
    fixedCostsPerMonth: d("28000000"),
    incomeTaxRate: d("0.34"),
  };
}

const RETENTION: SizedDriver = { input: "monthlyRetention", unit: "rate", direction: "up", frame: defaultDriverFrame("rate") };
const CAC: SizedDriver = { input: "customerAcquisitionCost", unit: "brl", direction: "down", frame: defaultDriverFrame("brl") };
const SQUAD: CostLine = { id: "squad", kind: "monthly", endsEarly: false, frame: { factors: [{ id: "amount", name: "squad", unit: "brl", why: "test" }] } };

interface Setup {
  launch?: number;
  adoption?: number;
  settle?: Map<NodeId, number>;
  factors?: [NodeId, ScenarioValues][];
  oneOff?: [string, number][];
  horizon?: number;
}

function inputs(setup: Setup): FeatureInputs {
  return {
    product: taruma(),
    rollout: { launchMonth: setup.launch ?? 1, adoptionMonths: setup.adoption ?? 0, settleMonths: setup.settle ?? new Map<NodeId, number>() },
    factors: new Map<NodeId, ScenarioValues>(setup.factors ?? []),
    costMonths: costMonthsOf(setup.oneOff ?? []),
    horizonMonths: setup.horizon ?? 12,
  };
}

// Monthly costs run from month 1; a one-off lands in its month.
function costMonthsOf(oneOff: [string, number][]): Map<string, CostMonths> {
  const months: Map<string, CostMonths> = new Map<string, CostMonths>([["squad", { from: 1, until: null }]]);
  for (const [id, month] of oneOff) {
    months.set(id, { from: month, until: null });
  }
  return months;
}

function run(shape: FeatureShape, given: FeatureInputs, scenario: ScenarioName = "base"): TreeResult {
  const checked: CheckedTree = checkedFeatureTree(shape);
  return evaluateTree(checked, featureInputValues(shape, given, scenario, null), given.horizonMonths);
}

// The product's own net profit with other inputs, as the plain product
// tree computes it: the reference the composed tree must agree with.
function productNetProfit(product: ProductInputs, month: number): Decimal {
  return valueIn(evaluateTree(CHECKED_PRODUCT_TREE, productInputValues(product), 12), "netProfit", month);
}

function texts(values: Decimal[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    out.push(value.toString());
  }
  return out;
}

describe("the composed tree", (): void => {
  it("with no goal and no cost, the feature changes nothing", (): void => {
    const result: TreeResult = run({ drivers: [], costs: [], fromZero: false }, inputs({}));
    for (const value of seriesOf(result, NET_IMPACT)) {
      expect(value.isZero()).toBe(true);
    }
  });

  it("a goal in place from month 1 equals the product run with the moved driver", (): void => {
    // Reach 20% × 0.5 pt among them = 0.1 pt across the product.
    const given: FeatureInputs = inputs({
      settle: new Map([["monthlyRetention", 0]]),
      factors: [
        [goalFactorNode("monthlyRetention", "reach"), same("0.2")],
        [goalFactorNode("monthlyRetention", "effect"), same("0.005")],
      ],
    });
    const result: TreeResult = run({ drivers: [RETENTION], costs: [], fromZero: false }, given);
    const moved: ProductInputs = { ...taruma(), monthlyRetention: d("0.986") };
    for (const month of [1, 6, 12]) {
      const expected: Decimal = productNetProfit(moved, month).minus(productNetProfit(taruma(), month));
      expect(valueIn(result, NET_IMPACT, month).toString()).toBe(expected.toString());
    }
  });

  it("adoption and the behaviour's transition build the change up month by month", (): void => {
    // Launch in month 3; full adoption after 2 months, behaviour settled
    // after 4: the change is target × adoption so far × transition so far.
    const given: FeatureInputs = inputs({
      launch: 3,
      adoption: 2,
      settle: new Map([["monthlyRetention", 4]]),
      factors: [
        [goalFactorNode("monthlyRetention", "reach"), same("1")],
        [goalFactorNode("monthlyRetention", "effect"), same("0.008")],
      ],
      horizon: 8,
    });
    const result: TreeResult = run({ drivers: [RETENTION], costs: [], fromZero: false }, given);
    // Month 3: 0.008 × 1/2 × 1/4 = 0.001; month 4: × 1 × 2/4 = 0.004;
    // month 5: × 3/4 = 0.006; month 6 on: 0.008.
    expect(texts(seriesOf(result, withNode("monthlyRetention")))).toEqual([
      "0.985", "0.985", "0.986", "0.989", "0.991", "0.993", "0.993", "0.993",
    ]);
  });

  it("a driver that goes down is today minus the goal's change", (): void => {
    const given: FeatureInputs = inputs({
      settle: new Map([["customerAcquisitionCost", 0]]),
      factors: [
        [goalFactorNode("customerAcquisitionCost", "reach"), same("0.5")],
        [goalFactorNode("customerAcquisitionCost", "effect"), same("10")],
      ],
    });
    const result: TreeResult = run({ drivers: [CAC], costs: [], fromZero: false }, given);
    expect(valueIn(result, withNode("customerAcquisitionCost"), 1).toString()).toBe("48");
  });

  it("a monthly cost comes off before the tax on profit", (): void => {
    const given: FeatureInputs = inputs({ factors: [[costFactorNode("squad", "amount"), same("100000")]] });
    const result: TreeResult = run({ drivers: [], costs: [SQUAD], fromZero: false }, given);
    // R$ 100,000 less profit means R$ 34,000 less tax on it.
    expect(valueIn(result, NET_IMPACT, 1).toString()).toBe("-66000");
    expect(valueIn(result, NET_IMPACT, 12).toString()).toBe("-66000");
  });

  it("a cost per customer follows the active customers and adoption", (): void => {
    const perCustomer: CostLine = {
      id: "ai",
      kind: "per-customer",
      endsEarly: false,
      frame: {
        factors: [
          { id: "users", name: "users", unit: "share", why: "test" },
          { id: "price", name: "price", unit: "brl", why: "test" },
        ],
      },
    };
    const given: FeatureInputs = inputs({
      launch: 2,
      adoption: 2,
      factors: [
        [costFactorNode("ai", "users"), same("0.1")],
        [costFactorNode("ai", "price"), same("0.5")],
      ],
      horizon: 3,
    });
    const result: TreeResult = run({ drivers: [], costs: [perCustomer], fromZero: false }, given);
    const users: Decimal[] = seriesOf(result, withNode("activeUsers"));
    const costs: string[] = texts(seriesOf(result, "feature.costs"));
    // Month 1: not launched. Month 2: half adopted. Month 3: all.
    expect(costs[0]).toBe("0");
    expect(costs[1]).toBe(users[1]?.times(d("0.05")).times(d("0.5")).toString());
    expect(costs[2]).toBe(users[2]?.times(d("0.05")).toString());
  });

  it("a monthly cost runs from its first month to its last only", (): void => {
    const team: CostLine = { id: "team", kind: "monthly", endsEarly: true, frame: { factors: [{ id: "amount", name: "team", unit: "brl", why: "test" }] } };
    const given: FeatureInputs = inputs({ factors: [[costFactorNode("team", "amount"), same("100")]], horizon: 6 });
    given.costMonths.set("team", { from: 2, until: 4 });
    const result: TreeResult = run({ drivers: [], costs: [team], fromZero: false }, given);
    expect(texts(seriesOf(result, "feature.costs"))).toEqual(["0", "100", "100", "100", "0", "0"]);
  });

  it("a one-off cost lands in its month only", (): void => {
    const oneOff: CostLine = { id: "security", kind: "one-off", endsEarly: false, frame: { factors: [{ id: "amount", name: "security", unit: "brl", why: "test" }] } };
    const given: FeatureInputs = inputs({ factors: [[costFactorNode("security", "amount"), same("500000")]], oneOff: [["security", 2]], horizon: 3 });
    const result: TreeResult = run({ drivers: [], costs: [oneOff], fromZero: false }, given);
    expect(texts(seriesOf(result, "feature.costs"))).toEqual(["0", "500000", "0"]);
  });
});

describe("runFeatureCase", (): void => {
  const shape: FeatureShape = { drivers: [RETENTION], costs: [SQUAD], fromZero: false };
  const given: FeatureInputs = inputs({
    settle: new Map([["monthlyRetention", 0]]),
    factors: [
      [goalFactorNode("monthlyRetention", "reach"), same("0.25")],
      [goalFactorNode("monthlyRetention", "effect"), { pessimistic: d("0.001"), base: d("0.004"), optimistic: d("0.008") }],
      [costFactorNode("squad", "amount"), same("400000")],
    ],
    horizon: 36,
  });

  it("gives three scenarios in order: a bigger effect, a bigger result", (): void => {
    const outcomes: Record<ScenarioName, FeatureOutcome> = runFeatureCase(shape, given, null);
    expect(outcomes.pessimistic.netImpactAtHorizon.lessThan(outcomes.base.netImpactAtHorizon)).toBe(true);
    expect(outcomes.base.netImpactAtHorizon.lessThan(outcomes.optimistic.netImpactAtHorizon)).toBe(true);
    expect(outcomes.base.rows).toHaveLength(36);
    expect(outcomes.base.value).toBeNull();
  });

  it("values the case when the company's settings exist", (): void => {
    const outcomes: Record<ScenarioName, FeatureOutcome> = runFeatureCase(shape, given, { annualDiscountRate: d("0.2"), evSalesMultiple: d("4") });
    expect(outcomes.base.value).not.toBeNull();
  });
});

describe("findDriverBreakEven", (): void => {
  const shape: FeatureShape = { drivers: [RETENTION], costs: [SQUAD], fromZero: false };
  const given: FeatureInputs = inputs({
    settle: new Map([["monthlyRetention", 0]]),
    factors: [[costFactorNode("squad", "amount"), same("400000")]],
    horizon: 36,
  });

  it("finds the change across the product that pays back by the target", (): void => {
    const result: DriverBreakEven = findDriverBreakEven(shape, given, "monthlyRetention", 24, d("0.015"));
    expect(result.kind).toBe("found");
    if (result.kind !== "found") {
      return;
    }
    // Just at the break-even, the case pays back by month 24; a little
    // less doesn't.
    expect(paybackWith(result.change)).not.toBeNull();
    expect(paybackWith(result.change) ?? 99).toBeLessThanOrEqual(24);
    const less: number | null = paybackWith(result.change.times(d("0.9")));
    expect(less === null || less > 24).toBe(true);
  });

  it("says when no change in the range pays back", (): void => {
    const expensive: FeatureInputs = inputs({
      settle: new Map([["monthlyRetention", 0]]),
      factors: [[costFactorNode("squad", "amount"), same("900000000")]],
      horizon: 36,
    });
    expect(findDriverBreakEven(shape, expensive, "monthlyRetention", 24, d("0.001")).kind).toBe("out-of-reach");
  });

  // Payback with the whole change in one factor (reach 100%).
  function paybackWith(change: Decimal): number | null {
    const withGoal: FeatureInputs = inputs({
      settle: new Map([["monthlyRetention", 0]]),
      factors: [
        [goalFactorNode("monthlyRetention", "reach"), same("1")],
        [goalFactorNode("monthlyRetention", "effect"), { pessimistic: change, base: change, optimistic: change }],
        [costFactorNode("squad", "amount"), same("400000")],
      ],
      horizon: 36,
    });
    return runFeatureCase(shape, withGoal, null).base.paybackMonth;
  }
});

describe("goalChange and checkAgainstBand", (): void => {
  it("multiplies the factors per scenario, or says it can't yet", (): void => {
    const factors: Map<NodeId, ScenarioValues> = new Map([
      [goalFactorNode("monthlyRetention", "reach"), same("0.25")],
      [goalFactorNode("monthlyRetention", "effect"), { pessimistic: d("0.002"), base: d("0.004"), optimistic: d("0.008") }],
    ]);
    const change: ScenarioValues | null = goalChange(RETENTION, factors);
    expect(change?.base.toString()).toBe("0.001");
    expect(change?.optimistic.toString()).toBe("0.002");
    expect(goalChange(RETENTION, new Map())).toBeNull();
  });

  it("flags a scenario past the band's favourable end", (): void => {
    const band: { low: Decimal; high: Decimal } = { low: d("0.98"), high: d("0.987") };
    const change: ScenarioValues = { pessimistic: ZERO, base: d("0.001"), optimistic: d("0.003") };
    expect(checkAgainstBand(d("0.985"), "up", band, change)).toEqual({ pessimistic: "inside", base: "inside", optimistic: "beyond" });
    const cac: ScenarioValues = { pessimistic: d("1"), base: d("5"), optimistic: d("20") };
    expect(checkAgainstBand(d("53"), "down", { low: d("40"), high: d("60") }, cac).optimistic).toBe("beyond");
  });
});

// A new product's launch case (PRD 08, R2): nothing without it, its launch
// plan with it.
describe("a launch from zero", (): void => {
  function plan(): ProductInputs {
    return { ...taruma(), activeUsersAtStart: ZERO, newUsersPerMonth: d("20000"), fixedCostsPerMonth: d("900000") };
  }

  function launchInputs(launch: number, adoption: number): FeatureInputs {
    return { ...inputs({ launch: launch, adoption: adoption }), product: plan() };
  }

  const LAUNCH: FeatureShape = { drivers: [], costs: [], fromZero: true };

  it("launched in month 1 at full adoption, the case is the plan's own net profit, month by month", (): void => {
    const result: TreeResult = run(LAUNCH, launchInputs(1, 0));
    for (const month of [1, 6, 12]) {
      expect(valueIn(result, NET_IMPACT, month).toFixed(6)).toBe(productNetProfit(plan(), month).toFixed(6));
    }
  });

  it("is zero before launch: no customers and no fixed costs", (): void => {
    const result: TreeResult = run(LAUNCH, launchInputs(4, 0));
    for (const month of [1, 2, 3]) {
      expect(valueIn(result, NET_IMPACT, month).isZero()).toBe(true);
    }
    expect(valueIn(result, NET_IMPACT, 4).isZero()).toBe(false);
  });

  it("ramps the plan's new customers with adoption", (): void => {
    const result: TreeResult = run(LAUNCH, launchInputs(1, 4));
    // Month 1 adds a quarter of the plan's new customers.
    expect(valueIn(result, withNode("activeUsers"), 1).toFixed(0)).toBe("5000");
    expect(valueIn(result, "without.activeUsers", 12).isZero()).toBe(true);
  });

  it("a feature on a product sold today is unchanged by the flag being off", (): void => {
    const off: TreeResult = run({ drivers: [], costs: [], fromZero: false }, launchInputs(1, 0));
    for (const value of seriesOf(off, NET_IMPACT)) {
      expect(value.isZero()).toBe(true);
    }
  });
});
