import type { IsoDate } from "./assumption.ts";
import type { BriefQuestion } from "./brief.ts";
import type { GapProposal } from "./suggestion.ts";

// ---- What's still missing (PRD 03, R7 and R9) ----
//
// One list, computed from what's stored (nothing about the list itself is
// saved): first the app's own checks on the brief, then the gaps the PM
// accepted from the analyst, in the order they were accepted. Ranking by
// effect on the result waits for PRD 04's lever ranking (R8).

// Why a gap left the list. Kept, never undone (core principle 2).
export type ClosedReason = "done" | "screen-attached" | "not-designed";

export interface GapClosure {
  reason: ClosedReason;
  closedOn: IsoDate;
  closedBy: string;
}

// The app's own check: an empty core answer, or no bar beyond the case's
// default.
export interface CheckItem {
  kind: "check";
  topic: BriefQuestion | "bar";
}

// A gap the PM accepted. Closed ones stay, struck through.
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
