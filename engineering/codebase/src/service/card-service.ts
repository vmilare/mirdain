import type { DatabaseSync } from "node:sqlite";
import { cardKindOf } from "../domain/cards.ts";
import type { CardKind } from "../domain/cards.ts";
import { isBaselineKey } from "../domain/case-sources.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { paybackWithValues, runCase } from "./case-service.ts";
import { ConflictError } from "./errors.ts";
import { getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";

// The analyst panel of value ideation (PRD 05, R2 to R4, R8): every
// proposal that shows as one of the four card kinds, waiting ones first.

// A benchmark's effect on the base scenario's payback, before the PM
// decides. Computed by the model; nothing is saved.
export interface CardEffect {
  paybackNow: number | null;
  paybackWith: number | null;
}

export interface AnalystCard {
  suggestion: Suggestion;
  kind: CardKind;
  // False for a benchmark on a number the lever map now holds (proposed
  // before 2026-11-20): it can only be dismissed.
  applies: boolean;
  // For a waiting benchmark that applies, when the case can run.
  effect: CardEffect | null;
}

export function listCards(database: DatabaseSync, featureId: string): AnalystCard[] {
  const view: FeatureView = getFeature(database, featureId);
  const initiativeId: string = view.feature.initiativeId;
  const paybackNow: number | null = basePayback(database, initiativeId);
  const waiting: AnalystCard[] = [];
  const decided: AnalystCard[] = [];
  for (const suggestion of listSuggestions(database, initiativeId, null)) {
    const kind: CardKind | null = cardKindOf(suggestion.payload);
    if (kind === null) {
      continue;
    }
    const card: AnalystCard = {
      suggestion: suggestion,
      kind: kind,
      applies: applies(suggestion),
      effect: null,
    };
    if (suggestion.status === "pending") {
      card.effect = effectOf(database, suggestion, card.applies, paybackNow);
      waiting.push(card);
    } else {
      decided.push(card);
    }
  }
  return waiting.concat(decided);
}

// How many cards still wait for the PM: what keeps ideation from being
// finished (journey-service.ts).
export function countWaitingCards(database: DatabaseSync, featureId: string): number {
  let count: number = 0;
  for (const card of listCards(database, featureId)) {
    if (card.suggestion.status === "pending") {
      count += 1;
    }
  }
  return count;
}

function applies(suggestion: Suggestion): boolean {
  return !(suggestion.payload.kind === "assumption-values" && isBaselineKey(suggestion.payload.key));
}

function effectOf(database: DatabaseSync, suggestion: Suggestion, cardApplies: boolean, paybackNow: number | null): CardEffect | null {
  const payload: Suggestion["payload"] = suggestion.payload;
  if (payload.kind !== "assumption-values" || !cardApplies) {
    return null;
  }
  return { paybackNow: paybackNow, paybackWith: paybackWithValues(database, suggestion.initiativeId, payload.key, payload.values) };
}

// Null when the case can't run yet (an assumption is missing).
function basePayback(database: DatabaseSync, initiativeId: string): number | null {
  try {
    return runCase(database, initiativeId).scenarios.base.paybackMonth;
  } catch (error: unknown) {
    if (error instanceof ConflictError) {
      return null;
    }
    throw error;
  }
}
