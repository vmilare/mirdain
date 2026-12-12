import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import { IMPLEMENTATION_STEPS } from "../domain/portfolio.ts";
import type { Feature, ImplementationStatus, ImplementationStep, StatusChange, User } from "../domain/portfolio.ts";
import { readFeature } from "../storage/portfolio.ts";
import { appendStatusChange, readStatusChanges } from "../storage/status.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";

// Where each feature is between its brief and the CFO's approval (PRD 01, R16).
// A feature moves forward one step at a time, once its step is finished
// (journey-service.ts checks that); it moves back by reopening an earlier
// step, with a reason (decision log, 2026-11-20). Every move is kept.

export type Direction = "next" | "previous";

// The longest reason we keep for reopening a step.
export const MAX_REASON_LENGTH: number = 500;

// The step after or before this one, or null at either end of the journey.
export function stepBeside(step: ImplementationStep, direction: Direction): ImplementationStep | null {
  const index: number = IMPLEMENTATION_STEPS.indexOf(step);
  const besideIndex: number = direction === "next" ? index + 1 : index - 1;
  return IMPLEMENTATION_STEPS[besideIndex] ?? null;
}

// A new feature starts at its brief, signed by whoever proposed it.
export function startFeatureStatus(database: DatabaseSync, featureId: string, by: User, today: IsoDate): void {
  appendStatusChange(database, "feature", featureId, { step: "brief", changedOn: today, changedBy: by.name, reason: null });
}

export function getFeatureStatus(database: DatabaseSync, featureId: string): ImplementationStatus {
  const feature: Feature = requireFeature(database, featureId);
  const changes: StatusChange[] = readStatusChanges(database, "feature", featureId);
  const current: StatusChange | undefined = changes[changes.length - 1];
  if (current === undefined) {
    // A feature saved before statuses existed: it is where every feature
    // starts, since the day it was proposed.
    return { current: { step: "brief", changedOn: feature.createdOn, changedBy: feature.createdBy, reason: null }, history: [] };
  }
  return { current: current, history: changes.slice(0, -1) };
}

// One step forward. Callers check first that the step is finished.
export function moveToNextStep(database: DatabaseSync, featureId: string, by: User, today: IsoDate): ImplementationStatus {
  const now: ImplementationStep = getFeatureStatus(database, featureId).current.step;
  const next: ImplementationStep | null = stepBeside(now, "next");
  if (next === null) {
    throw new ConflictError(`"${featureId}" is already at the last step (${now})`);
  }
  appendStatusChange(database, "feature", featureId, { step: next, changedOn: today, changedBy: by.name, reason: null });
  return getFeatureStatus(database, featureId);
}

// Back to an earlier step, saying why. The steps after it lock again and
// have to be finished again; nothing decided in them is lost.
export function reopenStep(
  database: DatabaseSync,
  featureId: string,
  step: ImplementationStep,
  reason: string,
  by: User,
  today: IsoDate,
): ImplementationStatus {
  const now: ImplementationStep = getFeatureStatus(database, featureId).current.step;
  if (IMPLEMENTATION_STEPS.indexOf(step) >= IMPLEMENTATION_STEPS.indexOf(now)) {
    throw new ConflictError(`Only a step before the current one (${now}) can be reopened, not ${step}`);
  }
  const cleanReason: string = reason.trim();
  if (cleanReason === "") {
    throw new ValidationError("Say why the step is reopened");
  }
  if (cleanReason.length > MAX_REASON_LENGTH) {
    throw new ValidationError(`A reason is at most ${MAX_REASON_LENGTH} characters`);
  }
  appendStatusChange(database, "feature", featureId, { step: step, changedOn: today, changedBy: by.name, reason: cleanReason });
  return getFeatureStatus(database, featureId);
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
