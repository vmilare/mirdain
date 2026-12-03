import type { LeverDirection, LeverId } from "./levers.ts";
import type { Decimal } from "../model/decimal.ts";
import type { AssumptionKey, Confidence, EvidenceType, IsoDate, ScenarioValues } from "./assumption.ts";
import type { CostKind, Factor } from "./sizing.ts";

// F21: everything the AI proposes lands here first. Nothing reaches the case
// until a person accepts it and becomes its owner (core principle 3).

// Values for an assumption, for all three scenarios, with the F7 grounding.
export interface AssumptionValuesProposal {
  kind: "assumption-values";
  key: AssumptionKey;
  customer: string;
  need: string;
  values: ScenarioValues;
  confidence: Confidence;
  rationale: string;
  // The study or data behind the values, and its date (PRD 05, R3: every
  // fact on a card has both). Empty on proposals made before 2026-11-20:
  // the card shows them as a hypothesis.
  source: string;
  date: string;
}

// A piece of evidence for an assumption, e.g. a survey finding with its page
// (F22).
export interface EvidenceProposal {
  kind: "evidence";
  key: AssumptionKey;
  type: EvidenceType;
  description: string;
  reference: string;
}

// Things that aren't numbers: a competitor that already offers it (F18), a
// risk (F20), a question the CFO will ask (F10), the initiative type (F19),
// a challenge to an assumption (F10).
export type InsightCategory = "competitor" | "risk" | "cfo-question" | "initiative-type" | "challenge";

export interface InsightProposal {
  kind: "insight";
  category: InsightCategory;
  title: string;
  detail: string;
  // Links or document references. Empty only when the AI is reasoning, not
  // reporting a fact.
  sources: string[];
}

// PRD 03, R7 and R9: something the case still lacks, why it matters, and
// the assumption it would change (null when it isn't about a number). It
// doesn't say how or from whom to get it: the analyst can't know who holds
// the information in the company; finding it is the PM's job (decision log,
// 2026-11-18). A screen request is a gap the analyst can only close by
// seeing one more screen: it names the step it can't see.
export interface ScreenRequest {
  step: string;
  assumption: AssumptionKey;
}

export interface GapProposal {
  kind: "gap";
  title: string;
  why: string;
  assumption: AssumptionKey | null;
  screenRequest: ScreenRequest | null;
}

// PRD 04, R2b and R5: a range for one of the product's levers, found in a
// study or published data. The PM judges whether it applies; accepted, it
// becomes the lever's range on the map.
export interface LeverRangeProposal {
  kind: "lever-range";
  lever: LeverId;
  low: Decimal;
  high: Decimal;
  // The study or data, e.g. "Central Bank, digital accounts report".
  source: string;
  // When the data is from, as the source states it.
  date: string;
  // Why it applies to this product.
  why: string;
}

// PRD 04, R4: a key metric the feature moves, which way, and why (a value
// driver; decision log, 2026-11-30). Accepted, it's one of the feature's
// confirmed drivers.
export interface LeverLinkProposal {
  kind: "lever-link";
  lever: LeverId;
  direction: LeverDirection;
  why: string;
}

// ---- Value sizing (PRD 05, section R) ----

// Evidence for how the feature moves one driver (R13): a study, an
// analogue (a company that did something similar) or the company's own
// data. Accepted, a goal can cite it.
export type DriverEvidenceKind = "study" | "analogue" | "own-data";

// How strong the evidence is, strongest first. "observational": users
// compared with non-users, which can't separate the feature from who
// chooses it (the classic trap, F10).
export type EvidenceStrength = "controlled-test" | "before-after" | "observational" | "survey" | "expert";

export type Comparability = "same" | "similar" | "different";

export interface DriverEvidenceProposal {
  kind: "driver-evidence";
  lever: LeverId;
  evidenceKind: DriverEvidenceKind;
  title: string;
  // What it found, in its own terms (e.g. "+4 to 7% 12-month retention
  // among users over 60").
  finding: string;
  strength: EvidenceStrength;
  // Compared with this company: country, customers, product.
  country: Comparability;
  customers: Comparability;
  product: Comparability;
  // What it means on the driver's scale, as a proposal with its
  // arithmetic: text, never a model input (core principle 3).
  onDriverScale: string;
  // The source's own words supporting the finding, copied after opening it
  // (founder, 2026-12-02: double-check the sources). Empty on cards made
  // before.
  quote: string;
  sources: string[];
  date: string;
}

// A frame for one driver's goal, other than reach × effect (R15).
export interface FrameProposal {
  kind: "sizing-frame";
  lever: LeverId;
  factors: Factor[];
  // Why the default doesn't fit this driver, brief or product.
  why: string;
}

export interface FactorProposal {
  factorId: string;
  values: ScenarioValues;
  // One sentence: why these three values (founder, 2026-12-02: a "?" on
  // each assumption shows it; the PM can keep it or rewrite it). Empty on
  // proposals made before.
  why: string;
}

// Three values for every factor of a driver's goal (R14), the months the
// new behaviour takes to settle, and the evidence cards it rests on.
export interface GoalProposal {
  kind: "sizing-goal";
  lever: LeverId;
  factors: FactorProposal[];
  settleMonths: number | null;
  cites: number[];
  confidence: Confidence;
  rationale: string;
}

// One of the feature's costs, with its values (R20).
export interface CostProposal {
  kind: "sizing-cost";
  name: string;
  costKind: CostKind;
  factors: Factor[];
  values: FactorProposal[];
  // A one-off's month, or a monthly cost's first month.
  month: number | null;
  // A monthly cost's last month (null: to the end of the case).
  endMonth: number | null;
  confidence: Confidence;
  rationale: string;
  sources: string[];
}

// When the feature launches and how fast it reaches its users (R23).
export interface RolloutProposal {
  kind: "sizing-rollout";
  launchMonth: number;
  adoptionMonths: number;
  rationale: string;
  sources: string[];
}

// The analyst's first draft of value sizing, in one go (founder,
// 2026-12-02): the rollout, a goal for each confirmed driver and the
// feature's costs. The screen shows it in place, already running the
// model; the PM tweaks any value, then keeps the draft (with the tweaks)
// or dismisses it. Keeping fills only what the PM hasn't set: their own
// values always win.
export interface DraftGoal {
  lever: LeverId;
  // null: the standard frame (reach × effect).
  factors: Factor[] | null;
  values: FactorProposal[];
  settleMonths: number;
  cites: number[];
  // The analyst's suggested target for the driver; the PM sets the real
  // one (founder, 2026-12-02).
  target: { value: Decimal; byMonth: number } | null;
}

export interface DraftCost {
  name: string;
  costKind: CostKind;
  factors: Factor[];
  values: FactorProposal[];
  month: number | null;
  endMonth: number | null;
}

export interface SizingDraftProposal {
  kind: "sizing-draft";
  rollout: { launchMonth: number; adoptionMonths: number } | null;
  goals: DraftGoal[];
  costs: DraftCost[];
  confidence: Confidence;
  rationale: string;
  sources: string[];
}

export type SuggestionPayload =
  | AssumptionValuesProposal
  | EvidenceProposal
  | InsightProposal
  | GapProposal
  | LeverRangeProposal
  | LeverLinkProposal
  | DriverEvidenceProposal
  | FrameProposal
  | GoalProposal
  | CostProposal
  | RolloutProposal
  | SizingDraftProposal;

export type SuggestionStatus = "pending" | "accepted" | "rejected";

export interface Suggestion {
  id: number;
  initiativeId: string;
  payload: SuggestionPayload;
  // Who proposed it, e.g. "Claude (MCP)".
  proposedBy: string;
  createdOn: IsoDate;
  status: SuggestionStatus;
  // Set when a person accepts or rejects it.
  decidedBy: string | null;
  decidedOn: IsoDate | null;
}

// An accepted insight. It has a human owner, like an assumption.
export interface Insight {
  id: number;
  initiativeId: string;
  category: InsightCategory;
  title: string;
  detail: string;
  sources: string[];
  owner: string;
  acceptedOn: IsoDate;
}
