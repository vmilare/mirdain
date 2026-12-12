import type { DatabaseSync } from "node:sqlite";
import { getLaunchPlan } from "./launch-plan-service.ts";
import type { IsoDate } from "../domain/assumption.ts";
import { isFinished } from "../domain/journey.ts";
import type { StepBlocker, StepCheck } from "../domain/journey.ts";
import type { MissingItem } from "../domain/missing.ts";
import type { ImplementationStatus, ImplementationStep, User } from "../domain/portfolio.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { readLeverLinks } from "../storage/lever-links.ts";
import { getLeverMap } from "./lever-map-service.ts";
import { proposeGoalDrivers } from "./value-driver-service.ts";
import type { LeverMap } from "./lever-map-service.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { countWaitingCards } from "./card-service.ts";
import { sizingGaps } from "./sizing-service.ts";
import { pitchIsFrozen } from "./pitch-service.ts";
import type { LeverId } from "../domain/levers.ts";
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
  const status: ImplementationStatus = moveToNextStep(database, featureId, by, today);
  // A finished brief hands its goal to the value drivers: the metrics it
  // points to arrive as the first hypotheses (decision log, 2026-11-30).
  if (check.step === "brief") {
    proposeGoalDrivers(database, featureId, today);
  }
  return status;
}

function blockersOf(database: DatabaseSync, featureId: string, step: ImplementationStep): StepBlocker[] {
  switch (step) {
    case "brief":
      return briefBlockers(database, featureId);
    case "lever-map":
      return leverMapBlockers(database, featureId);
    case "ideation":
      return ideationBlockers(database, featureId);
    // PRD 06: the pitch is finished once a version is frozen for approval.
    case "pitch":
      return pitchIsFrozen(database, featureId) ? [] : [{ kind: "pitch-not-frozen" }];
    // The last step: nothing after it.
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

// Every analyst card decided, and every goal and cost sized and defended
// (PRD 05, R22). One line per driver, not per factor, so the list stays
// short.
function ideationBlockers(database: DatabaseSync, featureId: string): StepBlocker[] {
  const blockers: StepBlocker[] = [];
  const waiting: number = countWaitingCards(database, featureId);
  if (waiting > 0) {
    blockers.push({ kind: "waiting-cards", count: waiting });
  }
  const goals: Set<LeverId> = new Set<LeverId>();
  let costValues: boolean = false;
  for (const gap of sizingGaps(database, featureId)) {
    switch (gap.kind) {
      case "rollout":
        blockers.push({ kind: "sizing-rollout" });
        break;
      case "no-drivers":
        blockers.push({ kind: "no-lever-link" });
        break;
      case "settle":
        goals.add(gap.lever);
        break;
      case "factor":
        if (gap.target.kind === "driver") {
          goals.add(gap.target.lever);
        } else {
          costValues = true;
        }
        break;
      case "cost-month":
        costValues = true;
        break;
      case "no-costs":
        blockers.push({ kind: "sizing-no-costs" });
        break;
      case "band-reason":
        blockers.push({ kind: "sizing-band", lever: gap.lever });
        break;
      case "target":
        blockers.push({ kind: "sizing-target", lever: gap.lever });
        break;
    }
  }
  for (const lever of goals) {
    blockers.push({ kind: "sizing-goal", lever: lever });
  }
  if (costValues) {
    blockers.push({ kind: "sizing-cost-values" });
  }
  return blockers;
}

// Every proposal decided, and at least one confirmed value driver that helps
// the result (PRD 04, R2b and R4; decision log, 2026-11-30). A feature that
// only hurts the product has no case to make. When the map can't run yet,
// any confirmed driver counts, since its effect can't be known.
function leverMapBlockers(database: DatabaseSync, featureId: string): StepBlocker[] {
  const blockers: StepBlocker[] = [];
  const initiativeId: string = getFeature(database, featureId).feature.initiativeId;
  const pending: Suggestion[] = listSuggestions(database, initiativeId, "pending").filter(
    (suggestion: Suggestion): boolean => suggestion.payload.kind === "lever-range" || suggestion.payload.kind === "lever-link",
  );
  if (pending.length > 0) {
    blockers.push({ kind: "pending-lever-proposals", count: pending.length });
  }
  if (getFeature(database, featureId).product.kind === "hypothetical") {
    // A new product's launch case (PRD 08, R2): the launch plan has to be
    // complete for the drivers to rank; moving one is optional, since the
    // plan is the whole product.
    const missing: number = getLaunchPlan(database, getFeature(database, featureId).product.id).missing.length;
    if (missing > 0) {
      blockers.push({ kind: "launch-plan", count: missing });
    }
    return blockers;
  }
  if (!hasHelpingDriver(database, featureId)) {
    blockers.push({ kind: "no-lever-link" });
  }
  return blockers;
}

function hasHelpingDriver(database: DatabaseSync, featureId: string): boolean {
  const map: LeverMap = getLeverMap(database, featureId);
  if (map.ranked.length === 0) {
    return readLeverLinks(database, featureId).size > 0;
  }
  for (const item of map.ranked) {
    if (item.effect === "helps") {
      return true;
    }
  }
  return false;
}
