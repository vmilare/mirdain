import type { Decimal } from "../model/decimal.ts";
import type { RetentionCaseInputs } from "../model/retention-case.ts";
import type { ScenarioName } from "../model/scenarios.ts";

// A date as "YYYY-MM-DD". This is only an alias for string: the checker
// doesn't enforce the format, so code that reads outside data must check it.
export type IsoDate = string;

// Core principle 2.
export type Confidence = "low" | "medium" | "high";

// From weakest to strongest (definitions/03-ideation/4-feature-set.md, F7).
export type EvidenceType =
  | "guess"
  | "benchmark"
  | "expert"
  | "market-research"
  | "interviews"
  | "customer-behavior"
  | "historical-data";

// Rates are stored as fractions (0.02, not 2) because that's what the model
// multiplies by. Screens show them as percentages.
export type Unit = "brl" | "fraction" | "count";

// Every model input that is an assumption. The horizon and the launch month
// are settings of the initiative, not assumptions with evidence.
export type AssumptionKey = Exclude<keyof RetentionCaseInputs, "horizonMonths" | "launchMonth">;

// F3: one value per scenario.
export type ScenarioValues = Record<ScenarioName, Decimal>;

// Where an assumption's value came from. "AI suggestion" is set when a person
// accepts a suggestion from the inbox (core principle 3).
// "lever map": a number of the product's business, read from its lever
// (PRD 05, 2026-11-20), never stored in the case. "ideation": a value the
// PM kept after exploring it in value ideation, with a reason (PRD 05, R6).
export type AssumptionSource = "manual" | "AI suggestion" | "import" | "ideation" | "lever map";

export interface Evidence {
  type: EvidenceType;
  // What it shows, e.g. "Survey of 1,200 account holders: 41% would use it".
  description: string;
  // Where to find it: file and page, link, dashboard name.
  reference: string;
  addedOn: IsoDate;
  addedBy: string;
}

// One version of an assumption's values. Versions are only ever added, never
// overwritten (core principle 2), so the full history can be shown.
export interface AssumptionRevision {
  values: ScenarioValues;
  confidence: Confidence;
  source: AssumptionSource;
  // The human who answers for this value.
  owner: string;
  changedOn: IsoDate;
  changedBy: string;
  reason: string;
}

export interface Assumption {
  initiativeId: string;
  key: AssumptionKey;
  unit: Unit;
  // F7 grounding: which customer this is about, and which need or behavior
  // the value depends on.
  customer: string;
  need: string;
  // True for assumptions about an effect of the initiative (e.g. the
  // retention gain). Observational data can't prove an effect; only a
  // controlled test can, so these get an extra check (F7, F10).
  measuresEffect: boolean;
  current: AssumptionRevision;
  // Earlier revisions, oldest first. Doesn't include `current`.
  history: AssumptionRevision[];
  evidence: Evidence[];
}
