import type { Confidence, IsoDate } from "./assumption.ts";
import type { Decimal } from "../model/decimal.ts";
import type { IsoMonth, MetricKey } from "./portfolio.ts";

// ---- The value levers of a product (PRD 04) ----
//
// Each lever is an input of the product tree (model/engine/
// standard-product-tree.ts) that the business can move or that moves on its
// own. The map ranks them by how much the product's 36-month contribution
// changes across each lever's range.

// Where a lever comes from (PRD 04, R1):
// - company: the company's own figures (its customers, costs);
// - domain: how a payment account makes money (balances, card spend, taxes);
// - market: what moves with competitors and rates (the Selic, rivals'
//   assistants eroding retention).
export type LeverLabel = "company" | "domain" | "market";

// How a lever's value is read and shown.
export type LeverUnit = "customers" | "fraction" | "brl" | "fraction-per-month";

export interface LeverDefinition {
  label: LeverLabel;
  unit: LeverUnit;
}

// The lever library for a payment account, in the order the product tree
// lists its inputs. `satisfies` checks each entry's shape; `as const` keeps
// the exact keys, so the type below is read from this object.
export const LEVERS = {
  monthlyRetention: { label: "company", unit: "fraction" },
  retentionTrendPerMonth: { label: "market", unit: "fraction-per-month" },
  newUsersPerMonth: { label: "company", unit: "customers" },
  averageBalancePerUser: { label: "domain", unit: "brl" },
  monthlyYieldKeptOnBalances: { label: "market", unit: "fraction" },
  cardSpendPerUser: { label: "domain", unit: "brl" },
  interchangeRate: { label: "domain", unit: "fraction" },
  costToServePerUser: { label: "company", unit: "brl" },
  customerAcquisitionCost: { label: "company", unit: "brl" },
  revenueTaxRate: { label: "domain", unit: "fraction" },
  // Below the contribution, for net profit (founder, 2026-12-02): the
  // product's fixed costs (people, platform, overhead) and the tax on profit.
  fixedCostsPerMonth: { label: "company", unit: "brl" },
  incomeTaxRate: { label: "domain", unit: "fraction" },
} as const satisfies Record<string, LeverDefinition>;

// Which side of the P&L a key metric sits on (founder, 2026-12-02: the
// analyst's cards are split by it). Revenue: what brings money in. Cost:
// what takes it out, taxes included.
export type LeverSide = "revenue" | "cost";

export const LEVER_SIDE: Record<keyof typeof LEVERS, LeverSide> = {
  monthlyRetention: "revenue",
  retentionTrendPerMonth: "revenue",
  newUsersPerMonth: "revenue",
  averageBalancePerUser: "revenue",
  monthlyYieldKeptOnBalances: "revenue",
  cardSpendPerUser: "revenue",
  interchangeRate: "revenue",
  costToServePerUser: "cost",
  customerAcquisitionCost: "cost",
  revenueTaxRate: "cost",
  fixedCostsPerMonth: "cost",
  incomeTaxRate: "cost",
};

// The product figures each lever is computed from (founder, 2026-12-02), so
// the PM can relate every key metric to the financial information entered
// for the product. A lever no figure records has none: its value is
// suggested (a standard template or a demo figure) until company setup.
export const LEVER_FIGURES: Record<keyof typeof LEVERS, MetricKey[]> = {
  monthlyRetention: ["activeUsers", "churnedUsers"],
  retentionTrendPerMonth: ["activeUsers", "churnedUsers"],
  newUsersPerMonth: ["newUsers"],
  averageBalancePerUser: ["averageBalance"],
  monthlyYieldKeptOnBalances: ["yieldKept"],
  cardSpendPerUser: ["cardSpend"],
  interchangeRate: ["interchangeRate"],
  costToServePerUser: ["costToServe", "activeUsers"],
  customerAcquisitionCost: ["acquisitionSpend", "newUsers"],
  revenueTaxRate: [],
  fixedCostsPerMonth: [],
  incomeTaxRate: [],
};

// `keyof typeof LEVERS`: `typeof` turns the object into its type, `keyof`
// takes that type's keys. So the union of lever ids is read from the
// library itself: "monthlyRetention" | "retentionTrendPerMonth" | ...
export type LeverId = keyof typeof LEVERS;

// A type predicate (10-29 log, section 13): true when the text names a
// lever of the library, and then the checker treats it as a LeverId.
export function isLeverId(text: string): text is LeverId {
  return Object.hasOwn(LEVERS, text);
}

// Where a lever's range comes from, in order of preference (PRD 04, R2b):
// a range the PM set (a benchmark the analyst found, or the PM's own
// estimate, founder 2026-12-02), else the product's history, else ±10%.
export type RangeOrigin = "benchmark" | "estimate" | "history" | "default";

// The two kinds of range the PM sets: one the analyst sourced and the PM
// accepted, or the PM's own, typed on the value drivers screen.
export type SetRangeOrigin = "benchmark" | "estimate";

export interface LeverRange {
  low: Decimal;
  high: Decimal;
  origin: RangeOrigin;
  // For a benchmark: the study or data and its date. For history: the
  // months it spans. For the default: empty (it has none).
  source: string;
  confidence: Confidence;
  // Who accepted it and when; null for history and the default.
  acceptedBy: string | null;
  acceptedOn: IsoDate | null;
}

export interface Lever {
  id: LeverId;
  label: LeverLabel;
  unit: LeverUnit;
  // Today's value: the latest month's, or a standard one before setup.
  value: Decimal;
  source: string;
  owner: string;
  confidence: Confidence;
  // The month the value is from, and the day its figure was entered; null
  // for a standard value.
  asOf: IsoMonth | null;
  enteredOn: IsoDate | null;
  range: LeverRange;
  // The product figures it's computed from (LEVER_FIGURES); empty for a
  // suggested lever, whose value no figure entered for the product gives.
  figures: MetricKey[];
  suggested: boolean;
}

// A range the PM set for a product's lever: an analyst's benchmark they
// accepted, or their own estimate. Only ever added; the newest is current
// (core principle 2).
export interface AcceptedRange {
  lever: LeverId;
  origin: SetRangeOrigin;
  low: Decimal;
  high: Decimal;
  source: string;
  acceptedOn: IsoDate;
  acceptedBy: string;
}

// ---- Value drivers: what a feature moves (decision log, 2026-11-30) ----
//
// The step once called the lever map is "Value drivers" on screen: the
// product's key metrics (its levers), and the feature's hypotheses about
// which of them it moves, and which way. Each hypothesis waits for the PM.

// Which way the feature moves the metric: up or down.
export type LeverDirection = "up" | "down";

// What that does to the product's result. Not a guess: the model knows
// whether the result rises or falls when the metric rises (the sign of its
// swing on the map), so "cost to serve up" hurts and "retention up" helps.
export type LeverEffect = "helps" | "hurts" | "neutral";

// `swing` is the result with the metric at the high end of its range minus
// the result at the low end: positive when more of the metric is better.
export function effectOf(direction: LeverDirection, swing: Decimal): LeverEffect {
  if (swing.isZero()) {
    return "neutral";
  }
  const moreIsBetter: boolean = swing.isPositive();
  const goesUp: boolean = direction === "up";
  return moreIsBetter === goesUp ? "helps" : "hurts";
}
