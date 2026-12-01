import type { AssumptionKey, IsoDate, ScenarioValues } from "./assumption.ts";
import type { BriefQuestion } from "./brief.ts";
import type { GapProposal } from "./suggestion.ts";

// ---- What's still missing (PRD 03, R7 and R9) ----
//
// One list, computed from what's stored (nothing about the list itself is
// saved): first the app's own checks on the brief, then the gaps the PM
// accepted from the analyst, in the order they were accepted. Ranking by
// effect on the result waits for PRD 04's lever ranking (R8).
//
// Closing a gap records an analysis: what the PM found, where it came from,
// and what it changed in the case (decision log, 2026-11-18). The pitch
// (PRD 06) cites these analyses as the sources behind its numbers.

// How a gap was closed. Kept, never undone (core principle 2).
// - applied: what was found changed an assumption of the case;
// - noted: what was found, in words, without a number;
// - screen-attached: the screen the analyst asked for was attached;
// - not-designed: the step isn't designed yet, so it's assumed.
export type ClosedReason = "applied" | "noted" | "screen-attached" | "not-designed";

// The change to the case an applied analysis made: the assumption's values
// before and after.
export interface AppliedChange {
  key: AssumptionKey;
  before: ScenarioValues;
  after: ScenarioValues;
}

export interface GapClosure {
  reason: ClosedReason;
  // What the PM found, in their words.
  finding: string;
  // Where it came from: a document, a quote, a dashboard, a person. May be
  // empty for a screen attached or a step not designed.
  source: string;
  applied: AppliedChange | null;
  closedOn: IsoDate;
  closedBy: string;
}

// The app's own check: no metric to improve, an empty core answer, no bar
// beyond the case's default, or a missed bar with no justification.
export interface CheckItem {
  kind: "check";
  topic: BriefQuestion | "bar" | "targets";
}

// A gap the PM accepted. Closed ones stay, struck through, with their
// analysis.
export interface GapItem {
  kind: "gap";
  suggestionId: number;
  gap: GapProposal;
  acceptedOn: IsoDate;
  acceptedBy: string;
  closure: GapClosure | null;
}

export type MissingItem = CheckItem | GapItem;

// A step the PM said isn't designed yet: the analyst assumes it, and the
// brief says so (PRD 03, R9).
export interface AssumedStep {
  step: string;
  saidBy: string;
  saidOn: IsoDate;
}

export interface MissingList {
  items: MissingItem[];
  assumedSteps: AssumedStep[];
}
