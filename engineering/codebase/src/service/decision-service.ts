import type { DatabaseSync } from "node:sqlite";
import type { Assumption, AssumptionRevision } from "../domain/assumption.ts";
import { BRIEF_QUESTIONS } from "../domain/brief.ts";
import type { AnswerWithHistory, Brief, TargetMetrics } from "../domain/brief.ts";
import type { BarInForce } from "../domain/bar.ts";
import type { Decision, DecisionEntry } from "../domain/journey.ts";
import type { GapClosure } from "../domain/missing.ts";
import { IMPLEMENTATION_STEPS } from "../domain/portfolio.ts";
import type { ImplementationStatus, ImplementationStep, StatusChange } from "../domain/portfolio.ts";
import type { Suggestion, SuggestionPayload } from "../domain/suggestion.ts";
import { readGapClosures } from "../storage/gap-closures.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { getFeatureBar } from "./bar-service.ts";
import { readCaseAssumptions } from "./case-assumptions.ts";
import { getBrief } from "./brief-service.ts";
import { getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";

// The decision record of a feature (decision log, 2026-11-20): every choice
// made in each step of its journey, with who made it and when. It is read
// back from what's already stored (the moves, the brief's answers, the bar,
// the analyst's proposals and the gaps closed), so it can't drift from
// them. Oldest first within each step.

export function getDecisions(database: DatabaseSync, featureId: string): DecisionEntry[] {
  const view: FeatureView = getFeature(database, featureId);
  const initiativeId: string = view.feature.initiativeId;
  const entries: DecisionEntry[] = [];
  entries.push(...movesOf(view.status, view.feature.name));
  const brief: Brief = getBrief(database, featureId);
  entries.push(...targetsOf(brief));
  entries.push(...answersOf(brief));
  entries.push(...barOf(getFeatureBar(database, featureId).inForce));
  const suggestions: Suggestion[] = listSuggestions(database, initiativeId, null);
  entries.push(...decidedSuggestions(suggestions));
  entries.push(...closedGaps(suggestions, readGapClosures(database, initiativeId)));
  entries.push(...keptValues(readCaseAssumptions(database, initiativeId)));
  return sortedByStepAndDate(entries);
}

// The first move is the proposal, at the brief. After that, a move to a later step
// finishes the step it left; a move to an earlier step reopens it.
function movesOf(status: ImplementationStatus, featureName: string): DecisionEntry[] {
  const changes: StatusChange[] = [...status.history, status.current];
  const entries: DecisionEntry[] = [];
  let before: StatusChange | null = null;
  for (const change of changes) {
    entries.push({
      step: stepOfMove(change, before),
      decidedBy: change.changedBy,
      decidedOn: change.changedOn,
      decision: moveDecision(change, before, featureName),
    });
    before = change;
  }
  return entries;
}

function isForward(change: StatusChange, before: StatusChange): boolean {
  return positionOf(change.step) > positionOf(before.step);
}

// A move forward belongs to the step it finished; any other to the step it opened.
function stepOfMove(change: StatusChange, before: StatusChange | null): ImplementationStep {
  if (before !== null && isForward(change, before)) {
    return before.step;
  }
  return change.step;
}

function moveDecision(change: StatusChange, before: StatusChange | null, featureName: string): Decision {
  if (before === null) {
    return { kind: "proposed", name: featureName };
  }
  if (isForward(change, before)) {
    return { kind: "continued", to: change.step };
  }
  return { kind: "reopened", from: before.step, reason: change.reason };
}

// What the feature aims to improve, once the PM picked something.
function targetsOf(brief: Brief): DecisionEntry[] {
  const current: TargetMetrics | null = brief.targets.current;
  if (current === null || current.metrics.length === 0) {
    return [];
  }
  return [
    {
      step: "brief",
      decidedBy: current.changedBy,
      decidedOn: current.changedOn,
      decision: { kind: "targets", metrics: current.metrics, earlierVersions: brief.targets.history.length },
    },
  ];
}

function answersOf(brief: Brief): DecisionEntry[] {
  const entries: DecisionEntry[] = [];
  for (const question of BRIEF_QUESTIONS) {
    const answer: AnswerWithHistory = brief.answers[question];
    if (answer.current !== null && answer.current.text !== "") {
      entries.push({
        step: "brief",
        decidedBy: answer.current.changedBy,
        decidedOn: answer.current.changedOn,
        decision: { kind: "answer", question: question, text: answer.current.text, earlierVersions: answer.history.length },
      });
    }
  }
  return entries;
}

// The bar counts as a decision only when it was chosen for this feature: an
// estimate. The company's bar is inherited, set for every feature before
// this one existed, and the case's own default was never chosen by anyone
// (decision log, 2026-11-30).
function barOf(bar: BarInForce): DecisionEntry[] {
  if (bar.source !== "estimate" || bar.setBy === null || bar.setOn === null) {
    return [];
  }
  return [{ step: "brief", decidedBy: bar.setBy, decidedOn: bar.setOn, decision: { kind: "bar", paybackMonths: bar.paybackMonths, source: bar.source } }];
}

function decidedSuggestions(suggestions: Suggestion[]): DecisionEntry[] {
  const entries: DecisionEntry[] = [];
  for (const suggestion of suggestions) {
    if (suggestion.status === "pending" || suggestion.decidedBy === null || suggestion.decidedOn === null) {
      continue;
    }
    entries.push({
      step: stepOfProposal(suggestion.payload),
      decidedBy: suggestion.decidedBy,
      decidedOn: suggestion.decidedOn,
      decision: { kind: "suggestion", status: suggestion.status, payload: suggestion.payload },
    });
  }
  return entries;
}

// Where each kind of proposal is decided: research and gaps in the brief,
// ranges and links on the lever map, the rest in value ideation (PRD 05).
function stepOfProposal(payload: SuggestionPayload): ImplementationStep {
  switch (payload.kind) {
    case "evidence":
    case "gap":
      return "brief";
    case "lever-range":
    case "lever-link":
      return "lever-map";
    case "insight":
    case "assumption-values":
    case "driver-evidence":
    case "sizing-frame":
    case "sizing-goal":
    case "sizing-cost":
    case "sizing-rollout":
    case "sizing-draft":
      return "ideation";
  }
}

function closedGaps(suggestions: Suggestion[], closures: Map<number, GapClosure>): DecisionEntry[] {
  const entries: DecisionEntry[] = [];
  for (const suggestion of suggestions) {
    const closure: GapClosure | undefined = closures.get(suggestion.id);
    if (closure === undefined || suggestion.payload.kind !== "gap") {
      continue;
    }
    entries.push({
      step: "brief",
      decidedBy: closure.closedBy,
      decidedOn: closure.closedOn,
      decision: { kind: "gap-closed", title: suggestion.payload.title, reason: closure.reason, finding: closure.finding },
    });
  }
  return entries;
}

// Every revision the PM kept in ideation, current or earlier.
function keptValues(assumptions: Assumption[]): DecisionEntry[] {
  const entries: DecisionEntry[] = [];
  for (const assumption of assumptions) {
    const revisions: AssumptionRevision[] = assumption.history.concat([assumption.current]);
    for (const revision of revisions) {
      if (revision.source === "ideation") {
        entries.push({
          step: "ideation",
          decidedBy: revision.changedBy,
          decidedOn: revision.changedOn,
          decision: { kind: "kept", key: assumption.key, base: revision.values.base, reason: revision.reason },
        });
      }
    }
  }
  return entries;
}

function positionOf(step: ImplementationStep): number {
  return IMPLEMENTATION_STEPS.indexOf(step);
}

// By step in the journey's order, then by date. Dates have no time of day,
// so a step's choices and its moves can't be interleaved exactly; the
// screen lists them apart (domain/journey.ts, isMove). sort() keeps the
// order of entries that compare equal, so moves stay in the order they
// were made.
function sortedByStepAndDate(entries: DecisionEntry[]): DecisionEntry[] {
  return entries.slice().sort((first: DecisionEntry, second: DecisionEntry): number => {
    const byStep: number = positionOf(first.step) - positionOf(second.step);
    if (byStep !== 0) {
      return byStep;
    }
    return first.decidedOn.localeCompare(second.decidedOn);
  });
}
