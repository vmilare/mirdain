import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import { IMPLEMENTATION_STEPS } from "../domain/portfolio.ts";
import type { Feature, ImplementationStatus, ImplementationStep, StatusChange, User } from "../domain/portfolio.ts";
import { readFeature } from "../storage/portfolio.ts";
import { appendStatusChange, readStatusChanges } from "../storage/status.ts";
import { ConflictError, NotFoundError } from "./errors.ts";

// Where each feature is between idea and the CFO's approval (PRD 01, R16).
// For now a person moves it, one step at a time (decision log, 2026-11-18);
// later PRDs will move it when their part is done.

export type Direction = "next" | "previous";

// The step after or before this one, or null at either end of the journey.
export function stepBeside(step: ImplementationStep, direction: Direction): ImplementationStep | null {
  const index: number = IMPLEMENTATION_STEPS.indexOf(step);
  const besideIndex: number = direction === "next" ? index + 1 : index - 1;
  return IMPLEMENTATION_STEPS[besideIndex] ?? null;
}

// A new feature starts at "idea", signed by whoever proposed it.
export function startFeatureStatus(database: DatabaseSync, featureId: string, by: User, today: IsoDate): void {
  appendStatusChange(database, "feature", featureId, { step: "idea", changedOn: today, changedBy: by.name });
}

export function getFeatureStatus(database: DatabaseSync, featureId: string): ImplementationStatus {
  const feature: Feature = requireFeature(database, featureId);
  const changes: StatusChange[] = readStatusChanges(database, "feature", featureId);
  const current: StatusChange | undefined = changes[changes.length - 1];
  if (current === undefined) {
    // A feature saved before statuses existed: it is where every feature
    // starts, since the day it was proposed.
    return { current: { step: "idea", changedOn: feature.createdOn, changedBy: feature.createdBy }, history: [] };
  }
  return { current: current, history: changes.slice(0, -1) };
}

export function moveFeature(
  database: DatabaseSync,
  featureId: string,
  direction: Direction,
  by: User,
  today: IsoDate,
): ImplementationStatus {
  const now: ImplementationStep = getFeatureStatus(database, featureId).current.step;
  const next: ImplementationStep | null = stepBeside(now, direction);
  if (next === null) {
    const end: string = direction === "next" ? "last" : "first";
    throw new ConflictError(`"${featureId}" is already at the ${end} step (${now})`);
  }
  appendStatusChange(database, "feature", featureId, { step: next, changedOn: today, changedBy: by.name });
  return getFeatureStatus(database, featureId);
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
