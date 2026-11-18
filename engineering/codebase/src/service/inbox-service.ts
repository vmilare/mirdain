import type { DatabaseSync } from "node:sqlite";
import type { Assumption, AssumptionRevision, IsoDate } from "../domain/assumption.ts";
import type {
  AssumptionValuesProposal,
  EvidenceProposal,
  InsightProposal,
  Suggestion,
  SuggestionPayload,
  SuggestionStatus,
} from "../domain/suggestion.ts";
import type { Insight } from "../domain/suggestion.ts";
import { appendEvidence, appendRevision, readAssumption } from "../storage/assumptions.ts";
import { inTransaction } from "../storage/database.ts";
import { decideSuggestion, insertInsight, insertSuggestion, listInsights, listSuggestions, readSuggestion } from "../storage/suggestions.ts";
import { checkScenarioOrder, requireInitiative } from "./case-service.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";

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
  if (payload.kind === "assumption-values") {
    checkScenarioOrder(payload.key, payload.values);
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
      applyValues(database, suggestion, payload, decision, today);
      return;
    case "evidence":
      applyEvidence(database, suggestion.initiativeId, payload, decision, today);
      return;
    case "insight":
      applyInsight(database, suggestion.initiativeId, payload, decision, today);
      return;
    case "gap":
      // Nothing to copy into the case: an accepted gap is read straight
      // from the accepted suggestions, for the brief's "what's still
      // missing" list (PRD 03, R7).
      return;
    default:
      return unknownPayload(payload);
  }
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
): void {
  const revision: AssumptionRevision = {
    values: payload.values,
    confidence: payload.confidence,
    source: "AI suggestion",
    owner: decision.owner,
    changedOn: today,
    changedBy: decision.decidedBy,
    reason: `Accepted suggestion #${suggestion.id} from ${suggestion.proposedBy}: ${payload.rationale}`,
  };
  appendRevision(database, suggestion.initiativeId, payload.key, { customer: payload.customer, need: payload.need }, revision);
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
