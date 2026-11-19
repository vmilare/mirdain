import type { DatabaseSync } from "node:sqlite";
import type { Lever, LeverId } from "../domain/levers.ts";
import type { Decimal } from "../model/decimal.ts";
import { evaluateTree, valueIn } from "../model/engine/evaluate.ts";
import { rankInputsBySwing } from "../model/engine/results.ts";
import type { InputRange, InputSwing } from "../model/engine/results.ts";
import {
  CHECKED_PRODUCT_TREE,
  PRODUCT_HORIZON_MONTHS,
  PRODUCT_RESULT_NODE,
  productInputValues,
} from "../model/engine/standard-product-tree.ts";
import type { ProductInputs } from "../model/engine/standard-product-tree.ts";
import { readLeverLinks } from "../storage/lever-links.ts";
import type { LeverLink } from "../storage/lever-links.ts";
import { getProductLevers } from "./lever-service.ts";
import type { ProductLevers } from "./lever-service.ts";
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
  // Set when the PM accepted that this feature moves the lever (R4).
  link: LeverLink | null;
}

export interface LeverMap {
  featureId: string;
  productId: string;
  productName: string;
  // The 36-month contribution with every lever at today's value; null when
  // the map can't run (levers missing).
  result: Decimal | null;
  horizonMonths: number;
  // Largest change first.
  ranked: RankedLever[];
  missing: LeverId[];
  profileSigned: boolean;
}

export function getLeverMap(database: DatabaseSync, featureId: string): LeverMap {
  const view: FeatureView = getFeature(database, featureId);
  const levers: ProductLevers = getProductLevers(database, view.product.id);
  const links: Map<LeverId, LeverLink> = readLeverLinks(database, featureId);
  const map: LeverMap = {
    featureId: featureId,
    productId: view.product.id,
    productName: view.product.name,
    result: null,
    horizonMonths: PRODUCT_HORIZON_MONTHS,
    ranked: [],
    missing: levers.missing,
    profileSigned: levers.profileSigned,
  };
  const today: ProductInputs | null = todaysInputs(levers);
  if (today === null) {
    return map;
  }
  const swings: InputSwing[] = rankInputsBySwing(
    CHECKED_PRODUCT_TREE,
    productInputValues(today),
    PRODUCT_HORIZON_MONTHS,
    rangesOf(levers.levers),
    PRODUCT_RESULT_NODE,
    PRODUCT_HORIZON_MONTHS,
  );
  const result: Decimal = valueIn(
    evaluateTree(CHECKED_PRODUCT_TREE, productInputValues(today), PRODUCT_HORIZON_MONTHS),
    PRODUCT_RESULT_NODE,
    PRODUCT_HORIZON_MONTHS,
  );
  map.result = result;
  map.ranked = rankedFrom(swings, levers.levers, links);
  return map;
}

// The product tree's inputs at today's values, or null if a lever or the
// starting customers are missing.
function todaysInputs(levers: ProductLevers): ProductInputs | null {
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

function rankedFrom(swings: InputSwing[], levers: Lever[], links: Map<LeverId, LeverLink>): RankedLever[] {
  const ranked: RankedLever[] = [];
  for (const swing of swings) {
    const lever: Lever | undefined = levers.find((item: Lever): boolean => item.id === swing.input);
    if (lever !== undefined) {
      ranked.push({
        lever: lever,
        resultAtLow: swing.resultAtLow,
        resultAtHigh: swing.resultAtHigh,
        swing: swing.swing,
        link: links.get(lever.id) ?? null,
      });
    }
  }
  return ranked;
}
