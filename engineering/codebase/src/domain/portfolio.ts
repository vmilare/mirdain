import type { IsoDate } from "./assumption.ts";
import type { Decimal } from "../model/decimal.ts";

// The structure the app is organized by (PRD 01, revision of 2026-11-17):
// one company, its products, and the features proposed for each product.
// Each feature owns one case (an `Initiative`). Plus the people who use the
// app, one of whom manages access.

// A month as "YYYY-MM", like IsoDate an alias the checker can't enforce.
export type IsoMonth = string;

// The company running the app. There is exactly one per database file.
export interface Company {
  name: string;
  // e.g. "Payment institution".
  legalType: string;
  createdOn: IsoDate;
}

// "existing": something the company sells today, with a baseline.
// "hypothetical": a product that doesn't exist yet; its case is its own P&L
// from a zero baseline (PRD 08).
export type ProductKind = "existing" | "hypothetical";

export interface Product {
  id: string;
  name: string;
  description: string;
  kind: ProductKind;
  createdOn: IsoDate;
  // The name of the user who added it.
  createdBy: string;
}

// The part of a product a person can edit after creating it. Pick keeps only
// the listed fields, so a rename can't touch the kind or who created it.
export type ProductDetails = Pick<Product, "name" | "description">;

export interface Feature {
  id: string;
  productId: string;
  // The feature's case: its assumptions, P&L and versions.
  initiativeId: string;
  name: string;
  description: string;
  createdOn: IsoDate;
  createdBy: string;
}

export type FeatureDetails = Pick<Feature, "name" | "description">;

// Three roles (decision log, 2026-11-18). Every action stays with the
// product team: the PM builds cases; the Head of Product builds cases too,
// sets the company's bar and manages access. Finance only reads: the app is
// not a workflow between Product and Finance.
export type UserRole = "pm" | "head-of-product" | "finance";

// A user the code has checked is the Head of Product (user-service.ts,
// requireHeadOfProduct). A function that takes one can't be called without
// that check.
export interface HeadOfProductUser extends User {
  role: "head-of-product";
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  addedOn: IsoDate;
  addedBy: string;
  // Both null while the user still has access. A removed user is kept, so
  // their past changes still name someone who existed.
  removedOn: IsoDate | null;
  removedBy: string | null;
}

// A user being added hasn't been removed. Omit drops the listed fields and
// keeps everything else, so a new field on User reaches NewUser on its own.
export type NewUser = Omit<User, "removedOn" | "removedBy">;

// The metrics a product's page shows (PRD 01, R5 as revised), in the
// screen's order. A feature's brief names up to three of them as what it
// aims to improve (decision log, 2026-11-30). The type is read from the
// array, so it's the only list.
export const METRIC_CARD_NAMES = ["newUsers", "churnedUsers", "nps", "revenuePerUser", "ltv", "cac"] as const;

// "newUsers" | "churnedUsers" | "nps" | "revenuePerUser" | "ltv" | "cac"
export type MetricCardName = (typeof METRIC_CARD_NAMES)[number];

// The monthly figures a product's metrics are computed from (decision log,
// 2026-11-18). Counts are customers; money is BRL; NPS is a score from -100
// to 100.
export type MetricKey =
  | "activeUsers"
  | "newUsers"
  | "churnedUsers"
  | "revenue"
  | "costToServe"
  | "acquisitionSpend"
  | "nps"
  // The drivers of a payment account's revenue (PRD 04): per active user and
  // month, the average balance and card spend; the share of the balance's
  // yield the company keeps, and the interchange rate on card spend.
  | "averageBalance"
  | "yieldKept"
  | "cardSpend"
  | "interchangeRate";

// One figure for one product and month. A new value for the same month and
// key is a new row; the newest is current (core principle 2).
export interface MetricInput {
  productId: string;
  month: IsoMonth;
  key: MetricKey;
  value: Decimal;
  // Where the figure comes from, e.g. "Operating figures, Oct 2026, row 14".
  source: string;
  enteredOn: IsoDate;
  enteredBy: string;
}

// ---- Implementation status (PRD 01, R16) ----

// Where an initiative is, from its brief to the CFO's approval, in order.
// The brief is the first step: the idea itself (name, what changes, who
// proposed it) heads the brief (decision log, 2026-11-30). This
// array is the only list of steps: the type below is read from it, so a
// step added here is a step everywhere, and the order of the array is the
// order of the journey.
export const IMPLEMENTATION_STEPS = ["brief", "lever-map", "ideation", "pitch", "approved"] as const;

// "brief" | "lever-map" | "ideation" | "pitch" | "approved"
export type ImplementationStep = (typeof IMPLEMENTATION_STEPS)[number];

// What has a status. Features now; hypothetical products with PRD 08.
export type StatusSubject = "feature" | "product";

// One move to a step. Moves are only ever added (core principle 2): the
// newest is the current step, the older ones are its history.
export interface StatusChange {
  step: ImplementationStep;
  changedOn: IsoDate;
  changedBy: string;
  // Why an earlier step was reopened (decision log, 2026-11-20); null for
  // the first step and every move forward.
  reason: string | null;
}

export interface ImplementationStatus {
  current: StatusChange;
  // Earlier moves, oldest first. Doesn't include `current`.
  history: StatusChange[];
}
