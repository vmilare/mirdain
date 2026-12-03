import type { LeverDirection, LeverId } from "./levers.ts";
import type { MetricCardName } from "./portfolio.ts";

// ---- From the brief's goal to the value drivers (decision log, 2026-11-30) ----
//
// The brief names the product metrics the feature aims to improve (PRD 03,
// R11). Each one points to the key metrics of the value drivers step that
// move it, and which way. When the brief is finished, the app proposes
// these as the feature's first hypotheses; the PM confirms or rejects each,
// like any proposal. This is a fixed table, not AI: the same goal always
// proposes the same drivers.

export interface GoalDriver {
  lever: LeverId;
  direction: LeverDirection;
  // Why the goal points here, in a few words, for the proposal's reason.
  reason: string;
}

// The metric's name in the proposal's reason. Stored text, like the
// analyst's reasons, so it's written once here in English.
export const GOAL_NAMES: Record<MetricCardName, string> = {
  newUsers: "New users",
  churnedUsers: "Churned users",
  nps: "NPS",
  revenuePerUser: "Revenue per active user",
  ltv: "Lifetime value",
  cac: "CAC",
};

export const GOAL_DRIVERS: Record<MetricCardName, GoalDriver[]> = {
  newUsers: [{ lever: "newUsersPerMonth", direction: "up", reason: "more new users each month is this metric going up" }],
  churnedUsers: [{ lever: "monthlyRetention", direction: "up", reason: "fewer churned users is the same as higher monthly retention" }],
  // NPS reaches the P&L only through customers staying longer (decision
  // log, 2026-11-12).
  nps: [{ lever: "monthlyRetention", direction: "up", reason: "a higher NPS reaches the result through customers staying longer" }],
  revenuePerUser: [
    { lever: "cardSpendPerUser", direction: "up", reason: "more revenue per user comes from more card spend" },
    { lever: "averageBalancePerUser", direction: "up", reason: "more revenue per user comes from larger balances kept in the account" },
  ],
  ltv: [{ lever: "monthlyRetention", direction: "up", reason: "a longer customer life is higher monthly retention" }],
  cac: [{ lever: "customerAcquisitionCost", direction: "down", reason: "a lower CAC is this metric going down" }],
};
