import type { IsoDate } from "./assumption.ts";

// ---- The bar (PRD 03, R10) ----
//
// The payback every feature is judged against: "the feature's case must pay
// back within N months". Months count from the case's month 1, when the
// spending starts, which is how the model already counts payback
// (model/payback.ts). Finance sets it for the whole company; a PM can ask
// for an exception for one feature, which counts only once Finance approves
// it. Every value is kept: a new one is a new row (core principle 2).

// Finance's bar for every feature. The newest is current.
export interface CompanyBar {
  paybackMonths: number;
  setOn: IsoDate;
  setBy: string;
}

// Before Finance sets a bar, the PM types their own, labelled "my estimate"
// (PRD 03, R3).
export interface BarEstimate {
  paybackMonths: number;
  changedOn: IsoDate;
  changedBy: string;
}

export type ExceptionStatus = "waiting" | "approved" | "rejected";

// A PM's request for a different bar for one feature, and Finance's answer.
// The decision fields are filled once, when Finance decides, and never
// changed after.
export interface BarException {
  id: number;
  featureId: string;
  paybackMonths: number;
  reason: string;
  requestedOn: IsoDate;
  requestedBy: string;
  status: ExceptionStatus;
  decidedOn: IsoDate | null;
  decidedBy: string | null;
  // Finance's note on the decision; empty if none.
  note: string;
}

// Where the bar a case is judged against comes from, in order of
// precedence (tech spec FR7).
export type BarSource = "exception" | "company" | "estimate" | "case";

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
  // At most one request waits at a time.
  waiting: BarException | null;
  // Every request, oldest first, including the waiting one.
  exceptions: BarException[];
}
