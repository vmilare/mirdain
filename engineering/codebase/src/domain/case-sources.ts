import type { AssumptionKey } from "./assumption.ts";
import type { LeverId } from "./levers.ts";

// ---- Where each number of a feature's case comes from (PRD 05, revision
// of 2026-11-20: one source for every number) ----
//
// A case has two kinds of number:
// - the product's business, which the lever map already holds (customers,
//   retention, balances, card spend, interchange, taxes). The case reads
//   them from there and never keeps its own copy, so the CFO can't find two
//   values for the same thing;
// - the feature's own bet (how many adopt, how much retention they gain,
//   what it costs). These are the case's assumptions, explored in ideation.

// `Extract<Union, Members>` keeps the members of a union that are also in
// the second type: here, the eight keys the lever map supplies. Its
// opposite, `Exclude` (10-29 log), keeps the rest: the feature's own keys.
export type BaselineKey = Extract<
  AssumptionKey,
  | "activeCustomersAtStart"
  | "baselineMonthlyRetention"
  | "baselineRetentionTrendPerMonth"
  | "averageBalancePerCustomer"
  | "monthlyYieldKeptOnBalances"
  | "monthlyCardSpendPerCustomer"
  | "interchangeRate"
  | "revenueTaxRate"
>;

export type FeatureAssumptionKey = Exclude<AssumptionKey, BaselineKey>;

// Where each baseline number is read: a lever, or the product's active users
// at the start (a fact the trees need, not a lever).
export type BaselineSource = LeverId | "activeUsers";

// `satisfies Record<BaselineKey, ...>` makes the table total: a baseline key
// without an entry, or an entry that isn't a baseline key (a typo in the
// `Extract` above), is a checker error.
export const BASELINE_SOURCES = {
  activeCustomersAtStart: "activeUsers",
  baselineMonthlyRetention: "monthlyRetention",
  baselineRetentionTrendPerMonth: "retentionTrendPerMonth",
  averageBalancePerCustomer: "averageBalancePerUser",
  monthlyYieldKeptOnBalances: "monthlyYieldKeptOnBalances",
  monthlyCardSpendPerCustomer: "cardSpendPerUser",
  interchangeRate: "interchangeRate",
  revenueTaxRate: "revenueTaxRate",
} as const satisfies Record<BaselineKey, BaselineSource>;

export function isBaselineKey(key: AssumptionKey): key is BaselineKey {
  return Object.hasOwn(BASELINE_SOURCES, key);
}

// The lever each of the feature's own assumptions moves (PRD 05, R5: the
// screen groups them under it). null: the feature's investment (its squad,
// payroll charges and one-off security cost), which moves no lever of the
// product's business.
//
// The same `satisfies Record<...>` over the union that `Exclude` built makes
// this table total too: a new feature assumption added to the case without
// a home here is a checker error, not a row missing from the screen.
export const FEATURE_ASSUMPTION_LEVERS = {
  chatbotUserShare: "monthlyRetention",
  chatbotPixAdoption: "monthlyRetention",
  retentionGainAmongFeatureUsers: "monthlyRetention",
  pixConversationsPerFeatureUserPerMonth: "costToServePerUser",
  aiCostPerConversation: "costToServePerUser",
  pixValuePerFeatureUserPerMonth: "costToServePerUser",
  fraudAndErrorLossRate: "costToServePerUser",
  squadMonthlyCost: null,
  payrollChargeRate: null,
  oneOffSecurityCost: null,
} as const satisfies Record<FeatureAssumptionKey, LeverId | null>;

// Where one number of a case comes from: the lever map (read-only in the
// case), or the feature's own bet, under the lever it moves.
export type CaseNumberOrigin = { kind: "lever-map"; source: BaselineSource } | { kind: "feature"; lever: LeverId | null };

export function originOf(key: AssumptionKey): CaseNumberOrigin {
  if (isBaselineKey(key)) {
    return { kind: "lever-map", source: BASELINE_SOURCES[key] };
  }
  return { kind: "feature", lever: FEATURE_ASSUMPTION_LEVERS[key] };
}
