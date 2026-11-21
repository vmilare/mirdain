import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import { isFinished } from "../domain/journey.ts";
import type { StepBlocker, StepCheck } from "../domain/journey.ts";
import type { MissingItem } from "../domain/missing.ts";
import type { ImplementationStatus, ImplementationStep, User } from "../domain/portfolio.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { readLeverLinks } from "../storage/lever-links.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { countWaitingCards } from "./card-service.ts";
import { getCaseView } from "./case-service.ts";
import { ConflictError } from "./errors.ts";
import { getMissing } from "./missing-service.ts";
import { getFeature } from "./portfolio-service.ts";
import { getFeatureStatus, moveToNextStep } from "./status-service.ts";

// A feature moves forward only when its current step is finished (decision
// log, 2026-11-20). The rules are in domain/journey.ts; this file reads what
// they need from storage.

// What still blocks the feature's current step.
export function checkCurrentStep(database: DatabaseSync, featureId: string): StepCheck {
  const step: ImplementationStep = getFeatureStatus(database, featureId).current.step;
  return { step: step, blockers: blockersOf(database, featureId, step) };
}

// Move the feature to the next step, or refuse and say what's missing.
export function advanceFeature(database: DatabaseSync, featureId: string, by: User, today: IsoDate): ImplementationStatus {
  const check: StepCheck = checkCurrentStep(database, featureId);
  if (!isFinished(check)) {
    const kinds: string[] = check.blockers.map((blocker: StepBlocker): string => blocker.kind);
    throw new ConflictError(`The ${check.step} step isn't finished yet: ${kinds.join(", ")}`);
  }
  return moveToNextStep(database, featureId, by, today);
}

function blockersOf(database: DatabaseSync, featureId: string, step: ImplementationStep): StepBlocker[] {
  switch (step) {
    case "brief":
      return briefBlockers(database, featureId);
    case "lever-map":
      return leverMapBlockers(database, featureId);
    case "ideation":
      return ideationBlockers(database, featureId);
    // Idea is finished once the feature exists. Pitch gets its rule with
    // PRD 06; approved is the last step.
    case "idea":
    case "pitch":
    case "approved":
      return [];
  }
}

// The brief's own checks (PRD 03, R7). The gaps the analyst raised don't
// block: research can go on while the case moves forward.
function briefBlockers(database: DatabaseSync, featureId: string): StepBlocker[] {
  const blockers: StepBlocker[] = [];
  const items: MissingItem[] = getMissing(database, featureId).items;
  for (const item of items) {
    if (item.kind === "check") {
      blockers.push({ kind: "brief-check", topic: item.topic });
    }
  }
  return blockers;
}

// Every analyst card decided, and a case the model can run (PRD 05).
function ideationBlockers(database: DatabaseSync, featureId: string): StepBlocker[] {
  const blockers: StepBlocker[] = [];
  const waiting: number = countWaitingCards(database, featureId);
  if (waiting > 0) {
    blockers.push({ kind: "waiting-cards", count: waiting });
  }
  const missing: number = getCaseView(database, getFeature(database, featureId).feature.initiativeId).missing.length;
  if (missing > 0) {
    blockers.push({ kind: "case-missing", count: missing });
  }
  return blockers;
}

// Every lever proposal decided, and at least one lever linked to the
// feature (PRD 04, R2b and R4).
function leverMapBlockers(database: DatabaseSync, featureId: string): StepBlocker[] {
  const blockers: StepBlocker[] = [];
  const initiativeId: string = getFeature(database, featureId).feature.initiativeId;
  const pending: Suggestion[] = listSuggestions(database, initiativeId, "pending").filter(
    (suggestion: Suggestion): boolean => suggestion.payload.kind === "lever-range" || suggestion.payload.kind === "lever-link",
  );
  if (pending.length > 0) {
    blockers.push({ kind: "pending-lever-proposals", count: pending.length });
  }
  if (readLeverLinks(database, featureId).size === 0) {
    blockers.push({ kind: "no-lever-link" });
  }
  return blockers;
}
