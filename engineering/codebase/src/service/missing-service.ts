import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { BarInForce } from "../domain/bar.ts";
import { BRIEF_QUESTIONS, QUESTION_PARTS } from "../domain/brief.ts";
import type { Brief } from "../domain/brief.ts";
import type { AssumedStep, GapClosure, GapItem, MissingItem, MissingList } from "../domain/missing.ts";
import type { Feature, User } from "../domain/portfolio.ts";
import type { GapProposal, Suggestion } from "../domain/suggestion.ts";
import { insertGapClosure, readGapClosures } from "../storage/gap-closures.ts";
import { readFeature } from "../storage/portfolio.ts";
import { readSuggestion } from "../storage/suggestions.ts";
import { getFeatureBar } from "./bar-service.ts";
import { getBrief } from "./brief-service.ts";
import { runCase } from "./case-service.ts";
import type { CaseResults } from "./case-service.ts";
import { ConflictError, NotFoundError } from "./errors.ts";
import { acceptSuggestion, listInbox } from "./inbox-service.ts";

// What's still missing from a feature's brief (PRD 03, R7, R9; tech spec
// FR13, FR14).
//
// The list is derived, never stored: every time it's asked for, it's worked
// out again from the facts that are stored (the answers, the bar, the
// accepted gaps and their closings). So it can't drift out of step with
// them: answer a question and its check is gone, because there is no list
// to forget to update.

export function getMissing(database: DatabaseSync, featureId: string): MissingList {
  const feature: Feature = requireFeature(database, featureId);
  const brief: Brief = getBrief(database, featureId);
  const items: MissingItem[] = checkItems(brief, getFeatureBar(database, featureId).inForce);
  if (needsJustification(database, feature, brief)) {
    items.push({ kind: "check", topic: "justification" });
  }
  const gaps: GapItem[] = acceptedGaps(database, feature.initiativeId);
  const assumed: AssumedStep[] = [];
  for (const gap of gaps) {
    items.push(gap);
    if (gap.closure?.reason === "not-designed" && gap.gap.screenRequest !== null) {
      assumed.push({ step: gap.gap.screenRequest.step, saidBy: gap.closure.closedBy, saidOn: gap.closure.closedOn });
    }
  }
  return { items: items, assumedSteps: assumed };
}

// The PM found what was missing: the gap stays, struck through.
export function markGapDone(database: DatabaseSync, featureId: string, suggestionId: number, by: User, today: IsoDate): MissingList {
  requireOpenGap(database, featureId, suggestionId);
  insertGapClosure(database, suggestionId, { reason: "done", closedOn: today, closedBy: by.name });
  return getMissing(database, featureId);
}

// "Not designed yet" on a screen request (R9): the analyst assumes the step
// and the brief says so. Works on a request still waiting in the inbox too:
// answering it is the PM's decision, so it's accepted first, signed.
export function answerNotDesigned(database: DatabaseSync, featureId: string, suggestionId: number, by: User, today: IsoDate): MissingList {
  const feature: Feature = requireFeature(database, featureId);
  const suggestion: Suggestion = requireGapSuggestion(database, feature, suggestionId);
  if (suggestion.payload.kind !== "gap" || suggestion.payload.screenRequest === null) {
    throw new ConflictError("Only a request for a screen can be answered \"not designed yet\"");
  }
  if (suggestion.status === "pending") {
    acceptSuggestion(database, suggestionId, { owner: by.name, decidedBy: by.name }, today);
  }
  requireOpenGap(database, featureId, suggestionId);
  insertGapClosure(database, suggestionId, { reason: "not-designed", closedOn: today, closedBy: by.name });
  return getMissing(database, featureId);
}

// A new screen answers every open request for one (R9). Called when a
// screen is attached.
export function closeScreenRequests(database: DatabaseSync, featureId: string, by: User, today: IsoDate): void {
  const feature: Feature = requireFeature(database, featureId);
  for (const gap of acceptedGaps(database, feature.initiativeId)) {
    if (gap.closure === null && gap.gap.screenRequest !== null) {
      insertGapClosure(database, gap.suggestionId, { reason: "screen-attached", closedOn: today, closedBy: by.name });
    }
  }
}

// ---- Helpers ----

// Empty core answers, in the brief's order, then the bar if nobody has set
// one (only the case's default).
function checkItems(brief: Brief, bar: BarInForce): MissingItem[] {
  const items: MissingItem[] = [];
  for (const question of BRIEF_QUESTIONS) {
    const text: string = brief.answers[question].current?.text ?? "";
    if (QUESTION_PARTS[question] === "core" && text === "") {
      items.push({ kind: "check", topic: question });
    }
  }
  if (bar.source === "case") {
    items.push({ kind: "check", topic: "bar" });
  }
  return items;
}

// A case that misses the bar needs the PM's word on why it's still worth
// doing (decision log, 2026-11-18). The model says whether it misses: the
// base scenario pays back after the bar, or not within the horizon. A case
// that can't run yet (assumptions missing) isn't judged.
function needsJustification(database: DatabaseSync, feature: Feature, brief: Brief): boolean {
  if ((brief.answers.justification.current?.text ?? "") !== "") {
    return false;
  }
  let results: CaseResults;
  try {
    results = runCase(database, feature.initiativeId);
  } catch (error: unknown) {
    if (error instanceof ConflictError) {
      return false;
    }
    throw error;
  }
  const payback: number | null = results.scenarios.base.paybackMonth;
  return payback === null || payback > results.targetPaybackMonth;
}

// Accepted gaps, in the order they were accepted (by date, then by id,
// which grows with time).
function acceptedGaps(database: DatabaseSync, initiativeId: string): GapItem[] {
  const closures: Map<number, GapClosure> = readGapClosures(database, initiativeId);
  const gaps: GapItem[] = [];
  for (const suggestion of listInbox(database, initiativeId, "accepted")) {
    if (suggestion.payload.kind === "gap") {
      gaps.push({
        kind: "gap",
        suggestionId: suggestion.id,
        gap: suggestion.payload,
        acceptedOn: suggestion.decidedOn ?? suggestion.createdOn,
        acceptedBy: suggestion.decidedBy ?? "",
        closure: closures.get(suggestion.id) ?? null,
      });
    }
  }
  gaps.sort(byAcceptance);
  return gaps;
}

function byAcceptance(first: GapItem, second: GapItem): number {
  if (first.acceptedOn !== second.acceptedOn) {
    return first.acceptedOn < second.acceptedOn ? -1 : 1;
  }
  return first.suggestionId - second.suggestionId;
}

function requireOpenGap(database: DatabaseSync, featureId: string, suggestionId: number): GapProposal {
  const feature: Feature = requireFeature(database, featureId);
  const suggestion: Suggestion = requireGapSuggestion(database, feature, suggestionId);
  if (suggestion.status !== "accepted" || suggestion.payload.kind !== "gap") {
    throw new ConflictError("Accept the gap first");
  }
  if (readGapClosures(database, feature.initiativeId).has(suggestionId)) {
    throw new ConflictError("That gap is already closed");
  }
  return suggestion.payload;
}

function requireGapSuggestion(database: DatabaseSync, feature: Feature, suggestionId: number): Suggestion {
  const suggestion: Suggestion | null = readSuggestion(database, suggestionId);
  if (suggestion === null || suggestion.initiativeId !== feature.initiativeId || suggestion.payload.kind !== "gap") {
    throw new NotFoundError(`No gap ${suggestionId} on "${feature.id}"`);
  }
  return suggestion;
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
