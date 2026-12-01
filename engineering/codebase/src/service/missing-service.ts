import type { DatabaseSync } from "node:sqlite";
import type { Assumption, AssumptionKey, Confidence, EvidenceType, IsoDate, ScenarioValues } from "../domain/assumption.ts";
import type { BarInForce } from "../domain/bar.ts";
import { BRIEF_QUESTIONS, QUESTION_PARTS } from "../domain/brief.ts";
import type { Brief } from "../domain/brief.ts";
import type { AssumedStep, GapClosure, GapItem, MissingItem, MissingList } from "../domain/missing.ts";
import type { Feature, User } from "../domain/portfolio.ts";
import type { GapProposal, Suggestion } from "../domain/suggestion.ts";
import { insertGapClosure, readGapClosures } from "../storage/gap-closures.ts";
import { inTransaction } from "../storage/database.ts";
import { readFeature } from "../storage/portfolio.ts";
import { readSuggestion } from "../storage/suggestions.ts";
import { getFeatureBar } from "./bar-service.ts";
import { getBrief } from "./brief-service.ts";
import { addEvidence, changeAssumption, requireAssumption, runCase } from "./case-service.ts";
import type { AssumptionChange, CaseResults } from "./case-service.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { acceptSuggestion, listInbox, proposeSuggestion } from "./inbox-service.ts";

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

// What the PM found, ready to change the case: the assumption's new
// values, how sure they are, who answers for them, what was found and where
// it came from.
export interface AppliedFinding {
  values: ScenarioValues;
  confidence: Confidence;
  owner: string;
  finding: string;
  evidenceType: EvidenceType;
  source: string;
}

// "Apply to the case" (decision log, 2026-11-18): what the PM found becomes
// a new revision of the gap's assumption, with the finding as its evidence,
// and the gap closes with that analysis on record. All three writes or none.
// The model reruns on its own: results are always computed, never stored.
export function applyGapToCase(
  database: DatabaseSync,
  featureId: string,
  suggestionId: number,
  found: AppliedFinding,
  by: User,
  today: IsoDate,
): MissingList {
  const gap: GapProposal = requireOpenGap(database, featureId, suggestionId);
  if (gap.assumption === null) {
    throw new ConflictError("This gap isn't about a number. Close it with a note instead.");
  }
  const finding: string = requireText(found.finding, "Say what you found");
  const source: string = requireText(found.source, "Say where it came from");
  const initiativeId: string = requireFeature(database, featureId).initiativeId;
  const before: Assumption = requireAssumption(database, initiativeId, gap.assumption);
  const key: AssumptionKey = gap.assumption;
  inTransaction(database, (): void => {
    const change: AssumptionChange = {
      customer: before.customer,
      need: before.need,
      values: found.values,
      confidence: found.confidence,
      owner: found.owner,
      reason: `Gap analysis: ${gap.title}. ${finding}`,
      source: "manual",
    };
    changeAssumption(database, initiativeId, key, change, by.name, today);
    addEvidence(database, initiativeId, key, { type: found.evidenceType, description: finding, reference: source, addedOn: today, addedBy: by.name });
    insertGapClosure(database, suggestionId, {
      reason: "applied",
      finding: finding,
      source: source,
      applied: { key: key, before: before.current.values, after: found.values },
      closedOn: today,
      closedBy: by.name,
    });
  });
  return getMissing(database, featureId);
}

// The longest risk title we keep: a few words, like the analyst's gaps.
export const MAX_RISK_TITLE_LENGTH: number = 200;

// A risk the PM already sees (decision log, 2026-11-30): what could go
// wrong, or evidence still missing, and the facts behind the concern. It
// goes straight onto the list, signed by the PM: it's stored like one of
// the analyst's gaps, proposed and accepted by the same person at once, so
// it closes the same way and the pitch cites it the same way.
export function addRisk(database: DatabaseSync, featureId: string, title: string, why: string, by: User, today: IsoDate): MissingList {
  const feature: Feature = requireFeature(database, featureId);
  const cleanTitle: string = requireText(title, "Say what the risk is");
  if (cleanTitle.length > MAX_RISK_TITLE_LENGTH) {
    throw new ValidationError(`Keep the risk under ${MAX_RISK_TITLE_LENGTH} characters; the why can be longer`);
  }
  const cleanWhy: string = requireText(why, "Say why it concerns you: the fact, data or source behind it");
  const risk: GapProposal = { kind: "gap", title: cleanTitle, why: cleanWhy, assumption: null, screenRequest: null };
  // Proposed, then accepted at once. Accepting runs its own transaction, so
  // these two can't share one; it can't fail here either: the texts are
  // checked above, and the owner is the signed-in PM.
  const proposed: Suggestion = proposeSuggestion(database, feature.initiativeId, risk, by.name, today);
  acceptSuggestion(database, proposed.id, { owner: by.name, decidedBy: by.name }, today);
  return getMissing(database, featureId);
}

// "Close with a note": what was found, in words, when it isn't a number (a
// definition agreed, a pilot planned). The note is required: nothing closes
// without a reason. The source may be empty.
export function closeGapWithNote(
  database: DatabaseSync,
  featureId: string,
  suggestionId: number,
  finding: string,
  source: string,
  by: User,
  today: IsoDate,
): MissingList {
  requireOpenGap(database, featureId, suggestionId);
  const note: string = requireText(finding, "Say what you found, or why the gap is closed");
  insertGapClosure(database, suggestionId, { reason: "noted", finding: note, source: source.trim(), applied: null, closedOn: today, closedBy: by.name });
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
  const finding: string = `Not designed yet: the analyst assumes "${suggestion.payload.screenRequest.step}".`;
  insertGapClosure(database, suggestionId, { reason: "not-designed", finding: finding, source: "", applied: null, closedOn: today, closedBy: by.name });
  return getMissing(database, featureId);
}

// A new screen answers every open request for one (R9). Called when a
// screen is attached; `screen` names it ("Screen 2: Confirm with
// biometrics").
export function closeScreenRequests(database: DatabaseSync, featureId: string, screen: string, by: User, today: IsoDate): void {
  const feature: Feature = requireFeature(database, featureId);
  for (const gap of acceptedGaps(database, feature.initiativeId)) {
    if (gap.closure === null && gap.gap.screenRequest !== null) {
      const finding: string = `Screen attached: ${screen}.`;
      insertGapClosure(database, gap.suggestionId, { reason: "screen-attached", finding: finding, source: "", applied: null, closedOn: today, closedBy: by.name });
    }
  }
}

// ---- Helpers ----

// In the screen's order: no metric to improve (decision log, 2026-11-30),
// empty core answers, then the bar if nobody has set one (only the case's
// default).
function checkItems(brief: Brief, bar: BarInForce): MissingItem[] {
  const items: MissingItem[] = [];
  if (brief.targets.current === null || brief.targets.current.metrics.length === 0) {
    items.push({ kind: "check", topic: "targets" });
  }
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

function requireText(text: string, message: string): string {
  const clean: string = text.trim();
  if (clean === "") {
    throw new ValidationError(message);
  }
  return clean;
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
