import type { DatabaseSync } from "node:sqlite";
import { APP_NAME } from "../config/app.ts";
import type { IsoDate } from "../domain/assumption.ts";
import { LEVERS } from "../domain/levers.ts";
import type { Lever, LeverDirection, LeverId } from "../domain/levers.ts";
import { ONE, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { appendLeverRange } from "../storage/lever-ranges.ts";
import type { MetricCardName, User } from "../domain/portfolio.ts";
import type { LeverLinkProposal, Suggestion } from "../domain/suggestion.ts";
import { GOAL_DRIVERS, GOAL_NAMES } from "../domain/value-drivers.ts";
import type { GoalDriver } from "../domain/value-drivers.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { getBrief } from "./brief-service.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { acceptSuggestion, proposeSuggestion } from "./inbox-service.ts";
import { getProductLevers } from "./lever-service.ts";
import type { ProductLevers } from "./lever-service.ts";
import { getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";

// The feature's value drivers (decision log, 2026-11-30): which of the
// product's key metrics it moves, and which way. They come from three
// places, and all of them are hypotheses until the PM confirms them:
// - the brief's goal, through a fixed table (domain/value-drivers.ts);
// - the analyst, through the MCP server (propose_lever_link);
// - the PM, who adds one directly (addDriver).

// Who signs the app's own proposals, so the PM can tell them from the
// analyst's.
export const FROM_THE_GOAL: string = `${APP_NAME}, from the brief's goal`;

// The longest reason we keep for a driver.
export const MAX_DRIVER_REASON_LENGTH: number = 500;

// Called when the brief is finished: proposes the drivers the goal points
// to, once per metric. A metric already proposed (by anyone, decided or
// not) isn't proposed again, so reopening and finishing the brief doesn't
// repeat them. Returns how many were proposed.
export function proposeGoalDrivers(database: DatabaseSync, featureId: string, today: IsoDate): number {
  const initiativeId: string = getFeature(database, featureId).feature.initiativeId;
  const goal: MetricCardName[] = getBrief(database, featureId).targets.current?.metrics ?? [];
  const already: Set<LeverId> = proposedLevers(database, initiativeId);
  let proposed: number = 0;
  for (const driver of driversOf(goal)) {
    if (!already.has(driver.lever)) {
      proposeSuggestion(database, initiativeId, driver, FROM_THE_GOAL, today);
      already.add(driver.lever);
      proposed += 1;
    }
  }
  return proposed;
}

// A driver the PM sees already: confirmed at once, signed by them, stored
// like any other proposal so the record and Claude see it the same way.
export function addDriver(
  database: DatabaseSync,
  featureId: string,
  lever: LeverId,
  direction: LeverDirection,
  why: string,
  by: User,
  today: IsoDate,
): Suggestion {
  const cleanWhy: string = why.trim();
  if (cleanWhy === "") {
    throw new ValidationError("Say why the feature moves this metric that way");
  }
  if (cleanWhy.length > MAX_DRIVER_REASON_LENGTH) {
    throw new ValidationError(`Keep the reason under ${MAX_DRIVER_REASON_LENGTH} characters`);
  }
  const initiativeId: string = getFeature(database, featureId).feature.initiativeId;
  const driver: LeverLinkProposal = { kind: "lever-link", lever: lever, direction: direction, why: cleanWhy };
  // Proposed, then accepted: accepting runs its own transaction.
  const proposed: Suggestion = proposeSuggestion(database, initiativeId, driver, by.name, today);
  return acceptSuggestion(database, proposed.id, { owner: by.name, decidedBy: by.name }, today);
}

// The PM's own range for one of the product's key metrics, typed on the
// value drivers screen (founder, 2026-12-02): mostly for the ones with no
// source yet. It belongs to the product, so every feature of it sees it, and
// it's signed and kept, never overwriting the one before (core principle
// 2). The range must hold today's value: the tornado charts are centred on
// today, with one end of the range on each side.
export function setRange(
  database: DatabaseSync,
  featureId: string,
  lever: LeverId,
  low: Decimal,
  high: Decimal,
  why: string,
  by: User,
  today: IsoDate,
): void {
  const cleanWhy: string = why.trim();
  if (cleanWhy === "") {
    throw new ValidationError("Say where the range comes from, or why you expect it");
  }
  if (cleanWhy.length > MAX_DRIVER_REASON_LENGTH) {
    throw new ValidationError(`Keep the reason under ${MAX_DRIVER_REASON_LENGTH} characters`);
  }
  const view: FeatureView = getFeature(database, featureId);
  const current: Lever = currentLever(getProductLevers(database, view.product.id), lever);
  checkRange(current, low, high);
  appendLeverRange(database, view.product.id, {
    lever: lever,
    origin: "estimate",
    low: low,
    high: high,
    source: cleanWhy,
    acceptedOn: today,
    acceptedBy: by.name,
  });
}

function currentLever(levers: ProductLevers, id: LeverId): Lever {
  const found: Lever | undefined = levers.levers.find((item: Lever): boolean => item.id === id);
  if (found === undefined) {
    throw new NotFoundError(`The product has no value for ${id} yet`);
  }
  return found;
}

function checkRange(lever: Lever, low: Decimal, high: Decimal): void {
  if (low.greaterThan(high)) {
    throw new ValidationError("The low end can't be above the high end");
  }
  if (lever.value.lessThan(low) || lever.value.greaterThan(high)) {
    throw new ValidationError("The range must include today's value");
  }
  const unit: string = LEVERS[lever.id].unit;
  if (unit === "fraction" && (low.lessThan(ZERO) || high.greaterThan(ONE))) {
    throw new ValidationError("A rate's range must stay between 0% and 100%");
  }
  if ((unit === "brl" || unit === "customers") && low.lessThan(ZERO)) {
    throw new ValidationError("The low end can't be below zero");
  }
}

// One proposal per key metric, in the goal's order. Two goals pointing to
// the same metric (churned users and NPS both to retention) make one
// proposal that names both.
function driversOf(goal: MetricCardName[]): LeverLinkProposal[] {
  const drivers: LeverLinkProposal[] = [];
  let rank: number = 1;
  for (const metric of goal) {
    for (const driver of GOAL_DRIVERS[metric]) {
      addReason(drivers, driver, `goal ${rank}, ${GOAL_NAMES[metric]}: ${driver.reason}`);
    }
    rank += 1;
  }
  return drivers;
}

function addReason(drivers: LeverLinkProposal[], driver: GoalDriver, reason: string): void {
  for (const existing of drivers) {
    if (existing.lever === driver.lever) {
      existing.why = `${existing.why}; ${reason}`;
      return;
    }
  }
  drivers.push({ kind: "lever-link", lever: driver.lever, direction: driver.direction, why: `From the brief's ${reason}` });
}

function proposedLevers(database: DatabaseSync, initiativeId: string): Set<LeverId> {
  const levers: Set<LeverId> = new Set<LeverId>();
  for (const suggestion of listSuggestions(database, initiativeId, null)) {
    if (suggestion.payload.kind === "lever-link") {
      levers.add(suggestion.payload.lever);
    }
  }
  return levers;
}
