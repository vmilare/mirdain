import type { IsoDate } from "./assumption.ts";

// ---- The bar (PRD 03, R10) ----
//
// The payback every feature is judged against: "the feature's case must pay
// back within N months". Months count from the case's month 1, when the
// spending starts, which is how the model already counts payback
// (model/payback.ts). The Head of Product enters it for the whole company,
// as the goal Finance set; a feature's case is always judged against it. If
// the case misses it, the PM says why it's still worth doing (the brief's
// "justification" answer); nobody approves anything (decision log,
// 2026-11-18). Every value is kept: a new one is a new row (core principle 2).

// The company's bar for every feature. The newest is current.
export interface CompanyBar {
  paybackMonths: number;
  setOn: IsoDate;
  setBy: string;
}

// Before the company has a bar, the PM types their own, labelled "my estimate"
// (PRD 03, R3).
export interface BarEstimate {
  paybackMonths: number;
  changedOn: IsoDate;
  changedBy: string;
}

// Where the bar a case is judged against comes from, in order of
// precedence (tech spec FR7).
export type BarSource = "company" | "estimate" | "case";

export interface BarInForce {
  paybackMonths: number;
  source: BarSource;
  // Who set it and when. Null for "case": the number the case was created
  // with, before the brief existed.
  setBy: string | null;
  setOn: IsoDate | null;
}

// Everything the brief shows about a feature's bar.
export interface FeatureBar {
  inForce: BarInForce;
  company: CompanyBar | null;
  estimate: BarEstimate | null;
}
