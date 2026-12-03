import type { DatabaseSync } from "node:sqlite";
import type { Assumption, AssumptionRevision, IsoDate, ScenarioValues } from "../domain/assumption.ts";
import type {
  AssumptionValuesProposal,
  EvidenceProposal,
  InsightProposal,
  LeverRangeProposal,
  Suggestion,
  SuggestionPayload,
  SuggestionStatus,
} from "../domain/suggestion.ts";
import type { Insight } from "../domain/suggestion.ts";
import { appendEvidence, appendRevision, readAssumption } from "../storage/assumptions.ts";
import { inTransaction } from "../storage/database.ts";
import { appendLeverLink } from "../storage/lever-links.ts";
import { appendLeverRange } from "../storage/lever-ranges.ts";
import type { Lever } from "../domain/levers.ts";
import { getProductLevers } from "./lever-service.ts";
import { readFeatureByInitiative } from "../storage/portfolio.ts";
import type { Feature } from "../domain/portfolio.ts";
import { decideSuggestion, insertInsight, insertSuggestion, listInsights, listSuggestions, readSuggestion } from "../storage/suggestions.ts";
import { checkScenarioOrder, requireInitiative } from "./case-service.ts";
import { refuseBaselineChange } from "./case-assumptions.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { applyCostProposal, applyFrameProposal, applyGoalProposal, applyRolloutProposal, checkSizingProposal, keepDraft } from "./sizing-service.ts";
import type { DraftOverride } from "./sizing-service.ts";

// The suggestion inbox (F21). AI output enters only through
// `proposeSuggestion` and reaches the case only through `acceptSuggestion`,
// which needs a human owner (core principle 3). The MCP server can call
// `proposeSuggestion` but has no tool that accepts.

export interface Decision {
  // The human who will answer for the accepted item.
  owner: string;
  // Who clicked "accept". In a single-user app, usually the same person.
  decidedBy: string;
}

export function proposeSuggestion(
  database: DatabaseSync,
  initiativeId: string,
  payload: SuggestionPayload,
  proposedBy: string,
  today: IsoDate,
): Suggestion {
  requireInitiative(database, initiativeId);
  if (payload.kind === "assumption-values" || payload.kind === "evidence") {
    // The lever map holds the business numbers (PRD 05, 2026-11-20).
    refuseBaselineChange(database, initiativeId, payload.key);
  }
  if (payload.kind === "assumption-values") {
    checkScenarioOrder(payload.key, payload.values);
  }
  if (payload.kind === "lever-range" && payload.low.greaterThan(payload.high)) {
    throw new ValidationError("A range's low end can't be above its high end");
  }
  if (payload.kind === "lever-range" || payload.kind === "lever-link") {
    requireFeatureOfCase(database, initiativeId);
  }
  if (payload.kind === "lever-range") {
    requireToday(database, requireFeatureOfCase(database, initiativeId).productId, payload);
  }
  if (payload.kind === "driver-evidence") {
    requireFeatureOfCase(database, initiativeId);
  }
  if (payload.kind === "sizing-frame" || payload.kind === "sizing-goal" || payload.kind === "sizing-cost" || payload.kind === "sizing-rollout" || payload.kind === "sizing-draft") {
    checkSizingProposal(database, requireFeatureOfCase(database, initiativeId).id, payload);
  }
  const id: number = insertSuggestion(database, initiativeId, payload, proposedBy, today);
  return requireSuggestion(database, id);
}

export function listInbox(
  database: DatabaseSync,
  initiativeId: string,
  status: SuggestionStatus | null,
): Suggestion[] {
  requireInitiative(database, initiativeId);
  return listSuggestions(database, initiativeId, status);
}

export function listAcceptedInsights(database: DatabaseSync, initiativeId: string): Insight[] {
  requireInitiative(database, initiativeId);
  return listInsights(database, initiativeId);
}

export function acceptSuggestion(
  database: DatabaseSync,
  suggestionId: number,
  decision: Decision,
  today: IsoDate,
): Suggestion {
  if (decision.owner.trim() === "") {
    throw new ValidationError("An accepted suggestion needs a human owner");
  }
  const suggestion: Suggestion = requirePending(database, suggestionId);

  // Both writes or neither: a value in the case with the suggestion still
  // "pending" would let it be accepted twice.
  inTransaction(database, (): void => {
    applyPayload(database, suggestion, decision, today);
    markDecided(database, suggestionId, "accepted", decision.decidedBy, today);
  });
  return requireSuggestion(database, suggestionId);
}

// Adapt (PRD 05, R4): the PM changes a benchmark's values before adopting
// it. The revision keeps the source "AI suggestion" and says it was adapted;
// the card is marked accepted.
export function adaptSuggestion(
  database: DatabaseSync,
  suggestionId: number,
  values: ScenarioValues,
  decision: Decision,
  today: IsoDate,
): Suggestion {
  if (decision.owner.trim() === "") {
    throw new ValidationError("An adapted suggestion needs a human owner");
  }
  const suggestion: Suggestion = requirePending(database, suggestionId);
  if (suggestion.payload.kind !== "assumption-values") {
    throw new ConflictError("Only a benchmark range has values to adapt");
  }
  checkScenarioOrder(suggestion.payload.key, values);
  const adapted: AssumptionValuesProposal = { ...suggestion.payload, values: values };
  inTransaction(database, (): void => {
    applyValues(database, suggestion, adapted, decision, today, "Adapted");
    markDecided(database, suggestionId, "accepted", decision.decidedBy, today);
  });
  return requireSuggestion(database, suggestionId);
}

// Keep the analyst's draft with the values the PM typed over it (PRD 05,
// section R; founder, 2026-12-02). Like adopting it, in one transaction.
export function keepSizingDraft(
  database: DatabaseSync,
  suggestionId: number,
  overrides: DraftOverride[],
  decision: Decision,
  today: IsoDate,
  skippedCosts: number[] = [],
): Suggestion {
  if (decision.owner.trim() === "") {
    throw new ValidationError("A kept draft needs a human owner");
  }
  const suggestion: Suggestion = requirePending(database, suggestionId);
  const payload: SuggestionPayload = suggestion.payload;
  if (payload.kind !== "sizing-draft") {
    throw new ConflictError("Only a value sizing draft can be kept with changes");
  }
  inTransaction(database, (): void => {
    keepDraft(database, requireFeatureOfCase(database, suggestion.initiativeId).id, payload, overrides, decision.owner, today, skippedCosts);
    markDecided(database, suggestionId, "accepted", decision.decidedBy, today);
  });
  return requireSuggestion(database, suggestionId);
}

export function rejectSuggestion(
  database: DatabaseSync,
  suggestionId: number,
  decidedBy: string,
  today: IsoDate,
): Suggestion {
  requirePending(database, suggestionId);
  markDecided(database, suggestionId, "rejected", decidedBy, today);
  return requireSuggestion(database, suggestionId);
}

function applyPayload(database: DatabaseSync, suggestion: Suggestion, decision: Decision, today: IsoDate): void {
  const payload: SuggestionPayload = suggestion.payload;
  switch (payload.kind) {
    case "assumption-values":
      applyValues(database, suggestion, payload, decision, today, "Accepted");
      return;
    case "evidence":
      applyEvidence(database, suggestion.initiativeId, payload, decision, today);
      return;
    case "insight":
      applyInsight(database, suggestion.initiativeId, payload, decision, today);
      return;
    case "lever-range":
      applyLeverRange(database, suggestion, payload, decision, today);
      return;
    case "lever-link":
      appendLeverLink(database, requireFeatureOfCase(database, suggestion.initiativeId).id, {
        lever: payload.lever,
        direction: payload.direction,
        why: payload.why,
        acceptedOn: today,
        acceptedBy: decision.decidedBy,
      });
      return;
    case "gap":
      // Nothing to copy into the case: an accepted gap is read straight
      // from the accepted suggestions, for the brief's "what's still
      // missing" list (PRD 03, R7).
      return;
    case "driver-evidence":
      // Nothing to copy either: accepted, it's evidence a goal can cite
      // (PRD 05, R13), read from the accepted suggestions.
      return;
    case "sizing-rollout":
      applyRolloutProposal(database, requireFeatureOfCase(database, suggestion.initiativeId).id, payload, decision.owner, today);
      return;
    case "sizing-frame":
      applyFrameProposal(database, requireFeatureOfCase(database, suggestion.initiativeId).id, payload, decision.owner, today);
      return;
    case "sizing-goal":
      applyGoalProposal(database, requireFeatureOfCase(database, suggestion.initiativeId).id, payload, decision.owner, today);
      return;
    case "sizing-cost":
      applyCostProposal(database, requireFeatureOfCase(database, suggestion.initiativeId).id, payload, decision.owner, today);
      return;
    case "sizing-draft":
      keepDraft(database, requireFeatureOfCase(database, suggestion.initiativeId).id, payload, [], decision.owner, today);
      return;
    default:
      return unknownPayload(payload);
  }
}

// PRD 04: an accepted benchmark becomes the range of the product's lever,
// with its source and date, signed by whoever accepted it.
function applyLeverRange(database: DatabaseSync, suggestion: Suggestion, payload: LeverRangeProposal, decision: Decision, today: IsoDate): void {
  const feature: Feature = requireFeatureOfCase(database, suggestion.initiativeId);
  appendLeverRange(database, feature.productId, {
    lever: payload.lever,
    origin: "benchmark",
    low: payload.low,
    high: payload.high,
    source: `${payload.source} (${payload.date})`,
    acceptedOn: today,
    acceptedBy: decision.decidedBy,
  });
}

// Levers belong to a product, and a case to a feature: a lever proposal
// only makes sense on a feature's case.
// A range must hold the lever's value today: the value drivers' tornado
// charts are centred on today, with one end of the range on each side
// (founder, 2026-12-02). A lever with no value yet can't be checked, so its
// range passes.
function requireToday(database: DatabaseSync, productId: string, payload: LeverRangeProposal): void {
  const lever: Lever | undefined = getProductLevers(database, productId).levers.find((item: Lever): boolean => item.id === payload.lever);
  if (lever !== undefined && (lever.value.lessThan(payload.low) || lever.value.greaterThan(payload.high))) {
    throw new ValidationError(`The range must include today's value (${lever.value.toString()})`);
  }
}

function requireFeatureOfCase(database: DatabaseSync, initiativeId: string): Feature {
  const feature: Feature | null = readFeatureByInitiative(database, initiativeId);
  if (feature === null) {
    throw new ConflictError("This case has no feature, so it has no product levers");
  }
  return feature;
}

// Unreachable while every kind has its case above: `never` makes the checker
// complain here as soon as a new kind is added and not handled.
function unknownPayload(payload: never): never {
  throw new Error(`Unknown suggestion: ${JSON.stringify(payload)}`);
}

function applyValues(
  database: DatabaseSync,
  suggestion: Suggestion,
  payload: AssumptionValuesProposal,
  decision: Decision,
  today: IsoDate,
  verb: "Accepted" | "Adapted",
): void {
  // Proposed before the rule existed, or the case gained a feature since.
  refuseBaselineChange(database, suggestion.initiativeId, payload.key);
  const revision: AssumptionRevision = {
    values: payload.values,
    confidence: payload.confidence,
    source: "AI suggestion",
    owner: decision.owner,
    changedOn: today,
    changedBy: decision.decidedBy,
    reason: `${verb} suggestion #${suggestion.id} from ${suggestion.proposedBy}: ${payload.rationale}${sourceNote(payload)}`,
  };
  appendRevision(database, suggestion.initiativeId, payload.key, { customer: payload.customer, need: payload.need }, revision);
}

// The values' source and date, kept in the revision's reason.
function sourceNote(payload: AssumptionValuesProposal): string {
  if (payload.source === "") {
    return "";
  }
  return ` (source: ${payload.source}, ${payload.date})`;
}

function applyEvidence(
  database: DatabaseSync,
  initiativeId: string,
  payload: EvidenceProposal,
  decision: Decision,
  today: IsoDate,
): void {
  const assumption: Assumption | null = readAssumption(database, initiativeId, payload.key);
  if (assumption === null) {
    throw new ConflictError(`Accept a value for "${payload.key}" before its evidence`);
  }
  appendEvidence(database, initiativeId, payload.key, {
    type: payload.type,
    description: payload.description,
    reference: payload.reference,
    addedOn: today,
    addedBy: decision.decidedBy,
  });
}

function applyInsight(
  database: DatabaseSync,
  initiativeId: string,
  payload: InsightProposal,
  decision: Decision,
  today: IsoDate,
): void {
  insertInsight(database, {
    initiativeId: initiativeId,
    category: payload.category,
    title: payload.title,
    detail: payload.detail,
    sources: payload.sources,
    owner: decision.owner,
    acceptedOn: today,
  });
}

function markDecided(
  database: DatabaseSync,
  suggestionId: number,
  status: "accepted" | "rejected",
  decidedBy: string,
  today: IsoDate,
): void {
  const changed: boolean = decideSuggestion(database, suggestionId, status, decidedBy, today);
  if (!changed) {
    throw new ConflictError(`Suggestion #${suggestionId} was already decided`);
  }
}

function requireSuggestion(database: DatabaseSync, suggestionId: number): Suggestion {
  const suggestion: Suggestion | null = readSuggestion(database, suggestionId);
  if (suggestion === null) {
    throw new NotFoundError(`No suggestion #${suggestionId}`);
  }
  return suggestion;
}

function requirePending(database: DatabaseSync, suggestionId: number): Suggestion {
  const suggestion: Suggestion = requireSuggestion(database, suggestionId);
  if (suggestion.status !== "pending") {
    throw new ConflictError(`Suggestion #${suggestionId} was already ${suggestion.status}`);
  }
  return suggestion;
}
