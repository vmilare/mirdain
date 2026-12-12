import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import { MAX_GOALS } from "../domain/company-goals.ts";
import type { CompanyGoal, FeatureGoalReview, GoalEvent, GoalProposal, GoalState, GoalStatement } from "../domain/company-goals.ts";
import type { Product, User } from "../domain/portfolio.ts";
import { checkGoal, featureEffect, productEffect } from "../model/company/goals.ts";
import type { GoalCheck, GoalEffect } from "../model/company/goals.ts";
import type { FinancialMonth } from "../model/company/financials.ts";
import type { FeatureLayer } from "../model/company/pro-forma.ts";
import { insertGoal, insertGoalEvent, insertGoalReview, insertGoalStatement, readGoalReviews, readLatestGoalStatement } from "../storage/company-goals.ts";
import { readFeature } from "../storage/portfolio.ts";
import { companyProjection, forecastCases, layerOf, layersFor, liveBaseLayer, projectWith, runnableCases } from "./company-financials-service.ts";
import type { CompanyProjection, FeatureCase, FeatureSelection } from "./company-financials-service.ts";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors.ts";
import { currentGoals, goalsInForce } from "./goal-state.ts";
import { requireHeadOfProduct } from "./user-service.ts";

// The company's goals (PRD 02, R2 and R13; founder, 2026-12-04), declared
// in Company setup. The Head of Product writes what the company intends;
// the analyst proposes up to three goals the model can check; Finance
// accepts them, picks the main one and retires them. The model then checks
// each goal on the pro forma, and says whether each product and feature
// works for it or against it. A feature against a goal needs the PM's
// review before its pitch is frozen.

// ---------- Writing and deciding ----------

export interface GoalsSetup {
  statement: GoalStatement | null;
  // Every goal ever proposed, oldest first, with where it stands.
  goals: CompanyGoal[];
  inForce: number;
  max: number;
}

export function getGoalsSetup(database: DatabaseSync): GoalsSetup {
  const goals: CompanyGoal[] = currentGoals(database);
  return {
    statement: readLatestGoalStatement(database),
    goals: goals,
    inForce: goals.filter((goal: CompanyGoal): boolean => goal.state === "accepted").length,
    max: MAX_GOALS,
  };
}

// The Head of Product writes (or rewrites) what the company intends.
export function writeGoalStatement(database: DatabaseSync, text: string, by: User, today: IsoDate): GoalsSetup {
  requireHeadOfProduct(by, "Only the Head of Product writes the company's goals");
  const trimmed: string = text.trim();
  if (trimmed === "") {
    throw new ValidationError("Write what the company intends for the next few years");
  }
  insertGoalStatement(database, trimmed, today, by.name);
  return getGoalsSetup(database);
}

// The analyst's proposal, from the newest text. It waits for Finance.
export function proposeCompanyGoal(database: DatabaseSync, proposal: GoalProposal, proposedBy: string, today: IsoDate): CompanyGoal {
  const statement: GoalStatement | null = readLatestGoalStatement(database);
  if (statement === null) {
    throw new ConflictError("The Head of Product hasn't written the company's goals yet");
  }
  if (proposal.title.trim() === "" || proposal.quote.trim() === "") {
    throw new ValidationError("A goal needs a short name and the words of the text it comes from");
  }
  const id: number = insertGoal(database, statement.id, proposal, proposedBy, today);
  return requireGoal(database, id);
}

export function acceptGoal(database: DatabaseSync, goalId: number, by: User, today: IsoDate): GoalsSetup {
  requireFinance(by);
  requireState(requireGoal(database, goalId), "proposed");
  const inForce: CompanyGoal[] = goalsInForce(database);
  if (inForce.length >= MAX_GOALS) {
    throw new ConflictError(`The company has ${MAX_GOALS} goals: retire one before accepting another`);
  }
  insertGoalEvent(database, { goalId: goalId, kind: "accepted", on: today, by: by.name });
  // The first goal in force is the main one until Finance picks another.
  if (inForce.length === 0) {
    insertGoalEvent(database, { goalId: goalId, kind: "main", on: today, by: by.name });
  }
  return getGoalsSetup(database);
}

export function dismissGoal(database: DatabaseSync, goalId: number, by: User, today: IsoDate): GoalsSetup {
  requireFinance(by);
  requireState(requireGoal(database, goalId), "proposed");
  insertGoalEvent(database, { goalId: goalId, kind: "dismissed", on: today, by: by.name });
  return getGoalsSetup(database);
}

export function retireGoal(database: DatabaseSync, goalId: number, by: User, today: IsoDate): GoalsSetup {
  requireFinance(by);
  const goal: CompanyGoal = requireGoal(database, goalId);
  requireState(goal, "accepted");
  insertGoalEvent(database, { goalId: goalId, kind: "retired", on: today, by: by.name });
  // The main goal retired: the oldest one left takes its place. goalsInForce
  // puts the newest "main" first, so the oldest is found by id instead.
  const next: CompanyGoal | undefined = oldestOf(goalsInForce(database));
  if (goal.main && next !== undefined) {
    insertGoalEvent(database, { goalId: next.id, kind: "main", on: today, by: by.name });
  }
  return getGoalsSetup(database);
}

// The goal proposed first: ids grow as goals are proposed.
function oldestOf(goals: CompanyGoal[]): CompanyGoal | undefined {
  let oldest: CompanyGoal | undefined = undefined;
  for (const goal of goals) {
    if (oldest === undefined || goal.id < oldest.id) {
      oldest = goal;
    }
  }
  return oldest;
}

export function setMainGoal(database: DatabaseSync, goalId: number, by: User, today: IsoDate): GoalsSetup {
  requireFinance(by);
  requireState(requireGoal(database, goalId), "accepted");
  insertGoalEvent(database, { goalId: goalId, kind: "main", on: today, by: by.name });
  return getGoalsSetup(database);
}

// Finance owns the goals once accepted (founder, 2026-12-04): the Head of
// Product writes them, Finance decides.
function requireFinance(user: User): void {
  if (user.role !== "finance") {
    throw new ForbiddenError("A person in Finance decides on the company's goals");
  }
}

function requireGoal(database: DatabaseSync, goalId: number): CompanyGoal {
  const goal: CompanyGoal | undefined = currentGoals(database).find((item: CompanyGoal): boolean => item.id === goalId);
  if (goal === undefined) {
    throw new NotFoundError(`No goal ${goalId}`);
  }
  return goal;
}

function requireState(goal: CompanyGoal, state: GoalState): void {
  if (goal.state !== state) {
    throw new ConflictError(`The goal "${goal.title}" is ${goal.state}, not ${state}`);
  }
}

// ---------- Checking the goals on the pro forma ----------

export interface GoalCheckRow {
  goal: CompanyGoal;
  // The pro forma without features, and with the ones switched on (null
  // when none is).
  baseline: GoalCheck;
  withFeatures: GoalCheck | null;
}

export interface GoalEffectCell {
  goalId: number;
  effect: GoalEffect;
  // A feature's review by the PM, when it works against the goal.
  review: FeatureGoalReview | null;
}

export interface AlignmentRow {
  id: string;
  name: string;
  // A feature's product; null for a product's own row.
  productName: string | null;
  cells: GoalEffectCell[];
  // A feature against a goal with no review yet.
  needsReview: boolean;
}

export interface CompanyGoalsView {
  setup: GoalsSetup;
  // False before any statements: nothing can be checked yet.
  checked: boolean;
  checks: GoalCheckRow[];
  products: AlignmentRow[];
  features: AlignmentRow[];
}

export function getCompanyGoals(database: DatabaseSync, selections: FeatureSelection[]): CompanyGoalsView {
  const setup: GoalsSetup = getGoalsSetup(database);
  const goals: CompanyGoal[] = goalsInForce(database);
  const projection: CompanyProjection | null = companyProjection(database);
  if (projection === null) {
    return { setup: setup, checked: false, checks: [], products: [], features: [] };
  }
  // Switched on: only features in the forecast. Pro or against: every
  // feature whose case can run, so the PM reviews before freezing.
  const chosen: { layers: FeatureLayer[] } = layersFor(forecastCases(database), selections);
  const cases: FeatureCase[] = runnableCases(database);
  const withFeatures: FinancialMonth[] | null = chosen.layers.length === 0 ? null : projectWith(projection, chosen.layers);
  const checks: GoalCheckRow[] = goals.map(
    (goal: CompanyGoal): GoalCheckRow => ({
      goal: goal,
      baseline: checkGoal(goal.fact, projection.actuals, projection.baseline),
      withFeatures: withFeatures === null ? null : checkGoal(goal.fact, projection.actuals, withFeatures),
    }),
  );
  return {
    setup: setup,
    checked: true,
    checks: checks,
    products: projection.products.map((product: Product): AlignmentRow => productRow(product, goals, projection)),
    features: cases.map((found: FeatureCase): AlignmentRow => featureRow(database, found, goals, projection)),
  };
}

function productRow(product: Product, goals: CompanyGoal[], projection: CompanyProjection): AlignmentRow {
  const cells: GoalEffectCell[] = goals.map(
    (goal: CompanyGoal): GoalEffectCell => ({ goalId: goal.id, effect: productEffect(goal.fact, projection.actuals, projection.baseline, product.id), review: null }),
  );
  return { id: product.id, name: product.name, productName: null, cells: cells, needsReview: false };
}

function featureRow(database: DatabaseSync, found: FeatureCase, goals: CompanyGoal[], projection: CompanyProjection): AlignmentRow {
  const withFeature: FinancialMonth[] = projectWith(projection, [layerOf(found, "base")]);
  const cells: GoalEffectCell[] = effectCells(database, found.feature.featureId, goals, projection, withFeature);
  return { id: found.feature.featureId, name: found.feature.name, productName: found.feature.productName, cells: cells, needsReview: needsReview(cells) };
}

function effectCells(database: DatabaseSync, featureId: string, goals: CompanyGoal[], projection: CompanyProjection, withFeature: FinancialMonth[]): GoalEffectCell[] {
  const reviews: FeatureGoalReview[] = readGoalReviews(database, featureId);
  return goals.map((goal: CompanyGoal): GoalEffectCell => {
    const effect: GoalEffect = featureEffect(goal.fact, projection.actuals, projection.baseline, withFeature);
    const review: FeatureGoalReview | undefined = reviews.find((item: FeatureGoalReview): boolean => item.goalId === goal.id);
    return { goalId: goal.id, effect: effect, review: review ?? null };
  });
}

function needsReview(cells: GoalEffectCell[]): boolean {
  return cells.some((cell: GoalEffectCell): boolean => cell.effect.alignment === "against" && cell.review === null);
}

// ---------- One feature against the goals ----------

// Why a feature can't be checked yet, or "checked".
export type FeatureGoalsState = "no-goals" | "no-statements" | "no-case" | "checked";

export interface FeatureGoals {
  state: FeatureGoalsState;
  goals: CompanyGoal[];
  cells: GoalEffectCell[];
  needsReview: boolean;
}

// The feature's live case (its base scenario) on the company's pro forma:
// what it does to each goal in force.
export function getFeatureGoals(database: DatabaseSync, featureId: string): FeatureGoals {
  if (readFeature(database, featureId) === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  const goals: CompanyGoal[] = goalsInForce(database);
  const empty: FeatureGoals = { state: "checked", goals: goals, cells: [], needsReview: false };
  if (goals.length === 0) {
    return { ...empty, state: "no-goals" };
  }
  const projection: CompanyProjection | null = companyProjection(database);
  if (projection === null) {
    return { ...empty, state: "no-statements" };
  }
  const layer: FeatureLayer | null = liveBaseLayer(database, featureId);
  if (layer === null) {
    return { ...empty, state: "no-case" };
  }
  const cells: GoalEffectCell[] = effectCells(database, featureId, goals, projection, projectWith(projection, [layer]));
  return { state: "checked", goals: goals, cells: cells, needsReview: needsReview(cells) };
}

// The PM reviews a feature that works against a goal: why it's still
// worth doing, or what will change. Kept with the feature and its pitch.
export function reviewFeatureGoal(database: DatabaseSync, featureId: string, goalId: number, text: string, by: User, today: IsoDate): FeatureGoals {
  if (by.role === "finance") {
    throw new ForbiddenError("The PM reviews a feature against the company's goals");
  }
  // Checked before anything is written, so a mistyped id leaves no orphan review.
  if (readFeature(database, featureId) === null) {
    throw new NotFoundError(`No feature ${featureId}`);
  }
  const goal: CompanyGoal | undefined = goalsInForce(database).find((item: CompanyGoal): boolean => item.id === goalId);
  if (goal === undefined) {
    throw new NotFoundError(`No goal ${goalId} in force`);
  }
  const trimmed: string = text.trim();
  if (trimmed === "") {
    throw new ValidationError("Say why the feature is still worth doing, or what will change");
  }
  insertGoalReview(database, { featureId: featureId, goalId: goalId, text: trimmed, writtenOn: today, writtenBy: by.name });
  return getFeatureGoals(database, featureId);
}

// Before the pitch is frozen: every goal the feature works against has the
// PM's review.
export function requireGoalsReviewed(database: DatabaseSync, featureId: string): void {
  const result: FeatureGoals = getFeatureGoals(database, featureId);
  if (!result.needsReview) {
    return;
  }
  const titles: string[] = [];
  for (const cell of result.cells) {
    const goal: CompanyGoal | undefined = result.goals.find((item: CompanyGoal): boolean => item.id === cell.goalId);
    if (cell.effect.alignment === "against" && cell.review === null && goal !== undefined) {
      titles.push(`"${goal.title}"`);
    }
  }
  throw new ConflictError(`This feature works against the company's goal ${titles.join(", ")}: review it before freezing the pitch`);
}
