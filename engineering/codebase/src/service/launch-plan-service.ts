import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import { LAUNCH_PLAN_LEVERS } from "../domain/launch-plan.ts";
import type { LaunchPlanEntry, LaunchPlanValue } from "../domain/launch-plan.ts";
import { LEVERS } from "../domain/levers.ts";
import type { LeverId, LeverUnit } from "../domain/levers.ts";
import type { Product, User } from "../domain/portfolio.ts";
import { ONE, ZERO } from "../model/decimal.ts";
import { insertLaunchPlanValue, readLaunchPlan, readLaunchPlanHistory } from "../storage/launch-plan.ts";
import { readProduct } from "../storage/portfolio.ts";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors.ts";

// A new product's launch plan (PRD 08, R2): the values its levers take
// before it has any figures. The product team writes it; Finance reads.
// Its launch case runs from zero against it (feature-tree.ts, fromZero).

export interface LaunchPlanRow {
  lever: LeverId;
  unit: LeverUnit;
  // Null until someone enters it.
  current: LaunchPlanValue | null;
  // Earlier values, oldest first.
  history: LaunchPlanValue[];
}

export interface LaunchPlanView {
  productId: string;
  rows: LaunchPlanRow[];
  // Levers still without a value: the case can't run until it's empty.
  missing: LeverId[];
}

export function getLaunchPlan(database: DatabaseSync, productId: string): LaunchPlanView {
  requireProductNotSold(database, productId);
  const history: LaunchPlanValue[] = readLaunchPlanHistory(database, productId);
  const rows: LaunchPlanRow[] = [];
  const missing: LeverId[] = [];
  for (const lever of LAUNCH_PLAN_LEVERS) {
    const values: LaunchPlanValue[] = history.filter((item: LaunchPlanValue): boolean => item.lever === lever);
    const current: LaunchPlanValue | null = values[values.length - 1] ?? null;
    if (current === null) {
      missing.push(lever);
    }
    rows.push({ lever: lever, unit: LEVERS[lever].unit, current: current, history: values.slice(0, -1) });
  }
  return { productId: productId, rows: rows, missing: missing };
}

export function setLaunchPlanValue(database: DatabaseSync, productId: string, lever: LeverId, entry: LaunchPlanEntry, by: User, today: IsoDate): LaunchPlanView {
  if (by.role === "finance") {
    throw new ForbiddenError("The product team writes a new product's launch plan; Finance reads it");
  }
  requireProductNotSold(database, productId);
  if (!LAUNCH_PLAN_LEVERS.includes(lever)) {
    throw new ValidationError(`"${lever}" isn't part of a launch plan: the taxes are the company's`);
  }
  checkValue(lever, entry);
  if (entry.source.trim().length < 3) {
    throw new ValidationError("Say where the value comes from: a benchmark, an analogue, or your own estimate");
  }
  insertLaunchPlanValue(database, productId, {
    lever: lever,
    value: entry.value,
    source: entry.source.trim(),
    confidence: entry.confidence,
    enteredBy: by.name,
    enteredOn: today,
  });
  return getLaunchPlan(database, productId);
}

// The plan's values the levers read, by lever (lever-service.ts).
export function launchPlanValues(database: DatabaseSync, productId: string): Map<LeverId, LaunchPlanValue> {
  return readLaunchPlan(database, productId);
}

// A rate is a share (0 to 1); the retention trend can be negative (an
// erosion); every other value is zero or more.
function checkValue(lever: LeverId, entry: LaunchPlanEntry): void {
  const unit: LeverUnit = LEVERS[lever].unit;
  if (unit === "fraction" && (entry.value.lessThan(ZERO) || entry.value.greaterThan(ONE))) {
    throw new ValidationError("A rate is between 0% and 100%");
  }
  if (unit !== "fraction-per-month" && entry.value.lessThan(ZERO)) {
    throw new ValidationError("This value can't be negative");
  }
}

function requireProductNotSold(database: DatabaseSync, productId: string): Product {
  const product: Product | null = readProduct(database, productId);
  if (product === null) {
    throw new NotFoundError(`No product "${productId}"`);
  }
  if (product.kind !== "hypothetical") {
    throw new ConflictError("A product sold today takes its values from its figures, not a launch plan");
  }
  return product;
}
