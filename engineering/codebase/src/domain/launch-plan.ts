import type { Confidence, IsoDate } from "./assumption.ts";
import type { LeverId } from "./levers.ts";
import type { Decimal } from "../model/decimal.ts";

// A new product's launch plan (PRD 08, R2): a product not sold yet has no
// monthly figures, so its levers' values are the plan the product team
// writes down, each with a source and a confidence (tenet 2). The taxes
// stay the company's (standard template or signed profile).

// The levers the plan sets: every lever but the two tax rates.
export const LAUNCH_PLAN_LEVERS: LeverId[] = [
  "newUsersPerMonth",
  "monthlyRetention",
  "retentionTrendPerMonth",
  "averageBalancePerUser",
  "monthlyYieldKeptOnBalances",
  "cardSpendPerUser",
  "interchangeRate",
  "costToServePerUser",
  "customerAcquisitionCost",
  "fixedCostsPerMonth",
];

export interface LaunchPlanValue {
  lever: LeverId;
  value: Decimal;
  source: string;
  confidence: Confidence;
  enteredBy: string;
  enteredOn: IsoDate;
}

export interface LaunchPlanEntry {
  value: Decimal;
  source: string;
  confidence: Confidence;
}
