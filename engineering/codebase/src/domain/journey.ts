import type { AssumptionKey, IsoDate } from "./assumption.ts";
import type { Decimal } from "../model/decimal.ts";
import type { BriefQuestion } from "./brief.ts";
import type { LeverId } from "./levers.ts";
import type { ClosedReason } from "./missing.ts";
import type { ImplementationStep, MetricCardName } from "./portfolio.ts";
import type { SuggestionPayload } from "./suggestion.ts";

// ---- Finishing a step of the journey (decision log, 2026-11-20) ----
//
// A feature moves forward only when its current step is finished, so the
// journey runs in order: no lever map before the brief, no ideation before
// the lever map. What "finished" means is a list of what still blocks the
// step; an empty list means the step is done.
//
// - brief: the app's own checks on the brief (PRD 03, R7): at least one
//   metric to improve, the four core answers, the company's bar, and a
//   justification when the case misses it.
// - lever map: every lever proposal from the analyst accepted or rejected,
//   and at least one lever the feature moves (PRD 04, R4).
// - ideation: no analyst card waiting for a decision, and a case that can
//   run (PRD 05, revision of 2026-11-20).
// - pitch: nothing yet; PRD 06 will say.

// One thing that keeps a step from being finished. Each kind has its own
// fields, so the screen can say exactly what's missing.
export type StepBlocker =
  | { kind: "brief-check"; topic: BriefQuestion | "bar" | "targets" }
  | { kind: "pending-lever-proposals"; count: number }
  | { kind: "no-lever-link" }
  | { kind: "waiting-cards"; count: number }
  // Value sizing, goals with evidence (PRD 05, R22).
  | { kind: "sizing-rollout" }
  | { kind: "sizing-goal"; lever: LeverId }
  | { kind: "sizing-band"; lever: LeverId }
  | { kind: "sizing-target"; lever: LeverId }
  | { kind: "sizing-no-costs" }
  | { kind: "sizing-cost-values" }
  // PRD 06: a version frozen for approval.
  | { kind: "pitch-not-frozen" };

export interface StepCheck {
  step: ImplementationStep;
  // Empty when the step is finished.
  blockers: StepBlocker[];
}

export function isFinished(check: StepCheck): boolean {
  return check.blockers.length === 0;
}

// ---- The decision record of each step (decision log, 2026-11-20) ----
//
// Every choice made in a step, with who made it and when, read back from
// what's already stored: nothing here is saved twice. A finished step shows
// its record read-only; reopening the step makes it editable again.

export type Decision =
  // The feature was proposed (with its brief, since 2026-11-30).
  | { kind: "proposed"; name: string }
  // The step was finished and the feature continued to the next one.
  | { kind: "continued"; to: ImplementationStep }
  // The step was reopened from a later one, and why.
  | { kind: "reopened"; from: ImplementationStep; reason: string | null }
  // The current answer to a brief question, and how many versions came before.
  | { kind: "answer"; question: BriefQuestion; text: string; earlierVersions: number }
  // The metrics the feature aims to improve, most important first.
  | { kind: "targets"; metrics: MetricCardName[]; earlierVersions: number }
  // The bar the case is judged against.
  | { kind: "bar"; paybackMonths: number; source: "company" | "estimate" }
  // An analyst's proposal accepted or rejected.
  | { kind: "suggestion"; status: "accepted" | "rejected"; payload: SuggestionPayload }
  // A gap closed, with what the PM found.
  | { kind: "gap-closed"; title: string; reason: ClosedReason; finding: string }
  // A value the PM kept in ideation, and why (PRD 05, R6).
  | { kind: "kept"; key: AssumptionKey; base: Decimal; reason: string };

export interface DecisionEntry {
  // The step the decision belongs to.
  step: ImplementationStep;
  decidedBy: string;
  decidedOn: IsoDate;
  decision: Decision;
}

// A move along the journey, as opposed to a choice made inside a step.
export function isMove(decision: Pick<Decision, "kind">): boolean {
  return decision.kind === "proposed" || decision.kind === "continued" || decision.kind === "reopened";
}
