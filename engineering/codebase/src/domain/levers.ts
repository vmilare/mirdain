import type { Confidence, IsoDate } from "./assumption.ts";
import type { Decimal } from "../model/decimal.ts";
import type { IsoMonth } from "./portfolio.ts";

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
} as const satisfies Record<string, LeverDefinition>;

// `keyof typeof LEVERS`: `typeof` turns the object into its type, `keyof`
// takes that type's keys. So the union of lever ids is read from the
// library itself: "monthlyRetention" | "retentionTrendPerMonth" | ...
export type LeverId = keyof typeof LEVERS;

// A type predicate (10-29 log, section 13): true when the text names a
// lever of the library, and then the checker treats it as a LeverId.
export function isLeverId(text: string): text is LeverId {
  return Object.hasOwn(LEVERS, text);
}

// Where a lever's range comes from, in order of preference (PRD 04, R2b).
export type RangeOrigin = "benchmark" | "history" | "default";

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
}

// A benchmark range the PM accepted for a product's lever. Only ever added;
// the newest is current (core principle 2).
export interface AcceptedRange {
  lever: LeverId;
  low: Decimal;
  high: Decimal;
  source: string;
  acceptedOn: IsoDate;
  acceptedBy: string;
}
