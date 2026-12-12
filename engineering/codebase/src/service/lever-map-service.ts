import type { DatabaseSync } from "node:sqlite";
import { effectOf } from "../domain/levers.ts";
import type { Lever, LeverEffect, LeverId } from "../domain/levers.ts";
import type { Decimal } from "../model/decimal.ts";
import { evaluateTree, valueIn } from "../model/engine/evaluate.ts";
import type { TreeResult } from "../model/engine/evaluate.ts";
import type { NodeId } from "../model/engine/tree.ts";
import { inputsFeeding, rankInputsBySwing } from "../model/engine/results.ts";
import type { InputRange, InputSwing } from "../model/engine/results.ts";
import {
  CHECKED_PRODUCT_TREE,
  PRODUCT_HORIZON_MONTHS,
  PRODUCT_HORIZONS,
  PRODUCT_RESULT_NODE,
  PRODUCT_NET_PROFIT_NODE,
  productInputValues,
} from "../model/engine/standard-product-tree.ts";
import type { ProductInputs } from "../model/engine/standard-product-tree.ts";
import { readLeverLinks } from "../storage/lever-links.ts";
import type { LeverLink } from "../storage/lever-links.ts";
import { getProductLevers } from "./lever-service.ts";
import type { ProductLevers } from "./lever-service.ts";
import { ValidationError } from "./errors.ts";
import { getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";

// The lever map of a feature's product (PRD 04, R1 to R4, R7): every lever
// moved from the low to the high end of its range, the others held at
// today's value, and the levers ranked by how much the product's 36-month
// contribution changes. The model computes every number (core principle 1).

export interface RankedLever {
  lever: Lever;
  // The 36-month contribution with the lever at each end of its range, and
  // the difference (high − low): negative for a cost.
  resultAtLow: Decimal;
  resultAtHigh: Decimal;
  swing: Decimal;
  // The same for the product's net profit (founder, 2026-12-02).
  netProfitAtLow: Decimal;
  netProfitAtHigh: Decimal;
  netProfitSwing: Decimal;
  // Whether the lever can move each result at all, read from the tree's
  // structure: fixed costs and the tax on profit come after the
  // contribution, so they can't move it. A chart shows only these.
  inContribution: boolean;
  inNetProfit: boolean;
  // Set when the PM confirmed that this feature moves the lever (R4), and
  // which way.
  link: LeverLink | null;
  // What the confirmed direction does to the result, from the sign of the
  // net profit's swing (the bottom line, which every lever reaches); null
  // without a link (decision log, 2026-11-30).
  effect: LeverEffect | null;
  // What each direction would do, for hypotheses not yet confirmed: the
  // screen labels a proposal "helps" or "hurts" before the PM decides.
  whenUp: LeverEffect;
  whenDown: LeverEffect;
}

export interface LeverMap {
  featureId: string;
  productId: string;
  productName: string;
  // The 36-month contribution with every lever at today's value; null when
  // the map can't run (levers missing).
  result: Decimal | null;
  // The net profit over the time frame with every lever at today's value;
  // null too when the map can't run.
  netProfit: Decimal | null;
  horizonMonths: number;
  // Largest change first.
  ranked: RankedLever[];
  missing: LeverId[];
  profileSigned: boolean;
  // A product not sold yet (PRD 08, R2): its levers are its launch plan.
  fromZero: boolean;
}

// Over 36 months unless the PM picks another time frame (6, 12 or 24);
// the journey's own checks always use 36.
export function getLeverMap(database: DatabaseSync, featureId: string, horizonMonths: number = PRODUCT_HORIZON_MONTHS): LeverMap {
  if (!PRODUCT_HORIZONS.includes(horizonMonths)) {
    throw new ValidationError(`Pick a time frame of ${PRODUCT_HORIZONS.join(", ")} months`);
  }
  const view: FeatureView = getFeature(database, featureId);
  const levers: ProductLevers = getProductLevers(database, view.product.id);
  const links: Map<LeverId, LeverLink> = readLeverLinks(database, featureId);
  const map: LeverMap = {
    featureId: featureId,
    productId: view.product.id,
    productName: view.product.name,
    result: null,
    netProfit: null,
    horizonMonths: horizonMonths,
    ranked: [],
    missing: levers.missing,
    profileSigned: levers.profileSigned,
    fromZero: view.product.kind === "hypothetical",
  };
  const today: ProductInputs | null = todaysInputs(levers);
  if (today === null) {
    return map;
  }
  const swings: InputSwing[] = swingsOn(today, levers.levers, PRODUCT_RESULT_NODE, horizonMonths);
  const netProfitSwings: InputSwing[] = swingsOn(today, levers.levers, PRODUCT_NET_PROFIT_NODE, horizonMonths);
  const run: TreeResult = evaluateTree(CHECKED_PRODUCT_TREE, productInputValues(today), horizonMonths);
  map.result = valueIn(run, PRODUCT_RESULT_NODE, horizonMonths);
  map.netProfit = valueIn(run, PRODUCT_NET_PROFIT_NODE, horizonMonths);
  map.ranked = rankedFrom(swings, netProfitSwings, levers.levers, links);
  return map;
}

// Every lever moved across its range, read on one of the tree's running
// totals in the time frame's last month: the total over the time frame.
function swingsOn(today: ProductInputs, levers: Lever[], resultNode: NodeId, horizonMonths: number): InputSwing[] {
  return rankInputsBySwing(CHECKED_PRODUCT_TREE, productInputValues(today), horizonMonths, rangesOf(levers), resultNode, horizonMonths);
}

// The product tree's inputs at today's values, or null if a lever or the
// starting customers are missing. Value sizing runs on the same values.
export function todaysInputs(levers: ProductLevers): ProductInputs | null {
  if (levers.startingUsers === null || levers.missing.length > 0) {
    return null;
  }
  return {
    activeUsersAtStart: levers.startingUsers,
    monthlyRetention: valueOf(levers, "monthlyRetention"),
    retentionTrendPerMonth: valueOf(levers, "retentionTrendPerMonth"),
    newUsersPerMonth: valueOf(levers, "newUsersPerMonth"),
    averageBalancePerUser: valueOf(levers, "averageBalancePerUser"),
    monthlyYieldKeptOnBalances: valueOf(levers, "monthlyYieldKeptOnBalances"),
    cardSpendPerUser: valueOf(levers, "cardSpendPerUser"),
    interchangeRate: valueOf(levers, "interchangeRate"),
    costToServePerUser: valueOf(levers, "costToServePerUser"),
    customerAcquisitionCost: valueOf(levers, "customerAcquisitionCost"),
    revenueTaxRate: valueOf(levers, "revenueTaxRate"),
    fixedCostsPerMonth: valueOf(levers, "fixedCostsPerMonth"),
    incomeTaxRate: valueOf(levers, "incomeTaxRate"),
  };
}

// Only called once `missing` is empty, so every lever is there; the throw
// is the guard if that ever stops being true.
function valueOf(levers: ProductLevers, id: LeverId): Decimal {
  const lever: Lever | undefined = levers.levers.find((item: Lever): boolean => item.id === id);
  if (lever === undefined) {
    throw new Error(`Lever ${id} has no value`);
  }
  return lever.value;
}

// Each lever's id is its input's id in the product tree.
function rangesOf(levers: Lever[]): InputRange[] {
  const ranges: InputRange[] = [];
  for (const lever of levers) {
    ranges.push({ input: lever.id, low: lever.range.low, high: lever.range.high });
  }
  return ranges;
}

// Which levers can move each result: the same for every product, since
// they all run the standard tree.
const IN_CONTRIBUTION: Set<NodeId> = inputsFeeding(CHECKED_PRODUCT_TREE, PRODUCT_RESULT_NODE);
const IN_NET_PROFIT: Set<NodeId> = inputsFeeding(CHECKED_PRODUCT_TREE, PRODUCT_NET_PROFIT_NODE);

// In the contribution's order; each lever carries its net profit swing too.
function rankedFrom(swings: InputSwing[], netProfitSwings: InputSwing[], levers: Lever[], links: Map<LeverId, LeverLink>): RankedLever[] {
  const ranked: RankedLever[] = [];
  for (const swing of swings) {
    const lever: Lever | undefined = levers.find((item: Lever): boolean => item.id === swing.input);
    const profit: InputSwing | undefined = netProfitSwings.find((item: InputSwing): boolean => item.input === swing.input);
    if (lever !== undefined && profit !== undefined) {
      const link: LeverLink | null = links.get(lever.id) ?? null;
      ranked.push({
        lever: lever,
        resultAtLow: swing.resultAtLow,
        resultAtHigh: swing.resultAtHigh,
        swing: swing.swing,
        netProfitAtLow: profit.resultAtLow,
        netProfitAtHigh: profit.resultAtHigh,
        netProfitSwing: profit.swing,
        inContribution: IN_CONTRIBUTION.has(lever.id),
        inNetProfit: IN_NET_PROFIT.has(lever.id),
        link: link,
        effect: link === null ? null : effectOf(link.direction, profit.swing),
        whenUp: effectOf("up", profit.swing),
        whenDown: effectOf("down", profit.swing),
      });
    }
  }
  return ranked;
}
