import type { DatabaseSync } from "node:sqlite";
import type { Confidence, IsoDate, ScenarioValues } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import { LEVERS } from "../domain/levers.ts";
import type { Lever, LeverDirection, LeverId, LeverUnit } from "../domain/levers.ts";
import { factorUnitOfLever } from "../domain/sizing.ts";
import type { CostKind, CostLineRecord, DriverGoalRecord, Factor, FactorUnit, FactorValuesRecord, Frame, RolloutRecord, SizingSource, SizingTarget } from "../domain/sizing.ts";
import type { CostProposal, DraftCost, DraftGoal, FactorProposal, FrameProposal, GoalProposal, RolloutProposal, SizingDraftProposal } from "../domain/suggestion.ts";
import type { CompanyValuation } from "../domain/valuation.ts";
import type { User } from "../domain/portfolio.ts";
import { ModelInputError } from "../model/checks.ts";
import { decimalFromInteger, ONE, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { PRODUCT_HORIZON_MONTHS } from "../model/engine/standard-product-tree.ts";
import type { ProductInputs } from "../model/engine/standard-product-tree.ts";
import type { NodeId } from "../model/engine/tree.ts";
import { checkAgainstBand, findDriverBreakEven, goalChange, runFeatureCase } from "../model/sizing/feature-case.ts";
import type { BandPlace, CostMonths, DriverBreakEven, FeatureInputs, FeatureOutcome } from "../model/sizing/feature-case.ts";
import { costFactorNode, costLineOf, goalFactorNode } from "../model/sizing/feature-tree.ts";
import type { CostLine, FeatureShape, SizedDriver } from "../model/sizing/feature-tree.ts";
import { defaultDriverFrame, frameProblems } from "../model/sizing/frame.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import {
  appendCostLine,
  appendDriverGoal,
  appendFactorValues,
  appendRollout,
  readCostLines,
  readDriverGoals,
  readFactorValues,
  readRollouts,
} from "../storage/sizing.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import type { PaybackTarget } from "../domain/company-goals.ts";
import { paybackTargetFor } from "./payback-target-service.ts";
import { requireInitiative } from "./case-service.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { getLeverMap, todaysInputs } from "./lever-map-service.ts";
import type { LeverMap, RankedLever } from "./lever-map-service.ts";
import { getProductLevers } from "./lever-service.ts";
import { getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";
import { getCompanyValuation } from "./valuation-service.ts";

// Value sizing, goals with evidence (PRD 05, section R): what the screen
// and Claude read (getSizing), the case it runs to (runSizing), and every
// change the PM makes. The API and the MCP server both call these.

export const SIZING_HORIZON_MONTHS: number = PRODUCT_HORIZON_MONTHS;
const MAX_REASON_LENGTH: number = 1000;

// ---------- What the screen reads ----------

export interface FactorView {
  factor: Factor;
  current: FactorValuesRecord | null;
  // Earlier revisions, oldest first.
  history: FactorValuesRecord[];
}

// The break-even, or why there's none yet.
// "needs-costs": with nothing to pay back, any gain would "pay back", so
// the break-even means nothing until the feature has its costs.
export type BreakEvenView = DriverBreakEven | { kind: "needs-rollout" } | { kind: "needs-costs" } | { kind: "cannot-run" };

export interface DriverSizingView {
  lever: LeverId;
  direction: LeverDirection;
  leverUnit: LeverUnit;
  unit: FactorUnit;
  today: Decimal;
  band: { low: Decimal; high: Decimal };
  bandSource: string;
  // The 36-month net profit gained with the driver at its band's
  // favourable end from month 1 (the tornado's number; spec Q3).
  prize: Decimal | null;
  goal: DriverGoalRecord;
  factors: FactorView[];
  // The goal once fully in place, across the product, and where the driver
  // lands; null while a factor has no value.
  change: ScenarioValues | null;
  landsAt: ScenarioValues | null;
  bandPlaces: Record<ScenarioName, BandPlace> | null;
  breakEven: BreakEvenView;
  // True when the break-even assumes the behaviour settles at once, because
  // the PM hasn't set the transition yet.
  breakEvenAssumesImmediate: boolean;
  // The analyst's suggested target, from its newest draft, waiting or
  // kept; the PM sets the real one (goal.target).
  suggestedTarget: { value: Decimal; byMonth: number; draftId: number } | null;
}

export interface CostView {
  line: CostLineRecord;
  factors: FactorView[];
}

// What's still needed: to run the case (the first five) and to finish the
// step (all of them).
export type SizingGap =
  | { kind: "rollout" }
  | { kind: "no-drivers" }
  | { kind: "settle"; lever: LeverId }
  | { kind: "factor"; target: SizingTarget; factorId: string }
  | { kind: "cost-month"; id: string }
  | { kind: "no-costs" }
  | { kind: "band-reason"; lever: LeverId }
  | { kind: "target"; lever: LeverId };

export interface SizingView {
  featureId: string;
  horizonMonths: number;
  // The month the case must pay back by: the main goal's month, or the
  // case's last (payback-target-service.ts).
  paybackTarget: PaybackTarget;
  rollout: RolloutRecord | null;
  rolloutHistory: RolloutRecord[];
  drivers: DriverSizingView[];
  costs: CostView[];
  missing: SizingGap[];
  // Evidence cards accepted for this feature: what a value can cite.
  citable: number[];
  // Today's values of the product's model, so the browser can run the
  // same case while the PM types (live what-if, R5); null when the
  // product's levers aren't all there.
  product: ProductInputs | null;
  // A product not sold yet (PRD 08, R2): the case runs from a zero
  // baseline, and "today's values" are its launch plan.
  fromZero: boolean;
}

export interface SizingResults {
  scenarios: Record<ScenarioName, FeatureOutcome>;
  paybackTarget: PaybackTarget;
  valuation: CompanyValuation | null;
}

// Everything read once, for one feature.
interface Loaded {
  view: FeatureView;
  initiative: Initiative;
  map: LeverMap;
  today: ProductInputs | null;
  fromZero: boolean;
  rollout: RolloutRecord | null;
  rolloutHistory: RolloutRecord[];
  goals: Map<LeverId, DriverGoalRecord>;
  costs: CostLineRecord[];
  values: FactorValuesRecord[];
  target: PaybackTarget;
  // The analyst's drafts not dismissed, oldest first.
  drafts: { id: number; payload: SizingDraftProposal }[];
}

function load(database: DatabaseSync, featureId: string): Loaded {
  const view: FeatureView = getFeature(database, featureId);
  const initiative: Initiative = requireInitiative(database, view.feature.initiativeId);
  const rollouts: RolloutRecord[] = readRollouts(database, featureId);
  return {
    view: view,
    initiative: initiative,
    map: getLeverMap(database, featureId, SIZING_HORIZON_MONTHS),
    today: todaysInputs(getProductLevers(database, view.product.id)),
    fromZero: view.product.kind === "hypothetical",
    rollout: rollouts[rollouts.length - 1] ?? null,
    rolloutHistory: rollouts.slice(0, -1),
    goals: readDriverGoals(database, featureId),
    costs: activeCosts(readCostLines(database, featureId)),
    values: readFactorValues(database, featureId),
    target: paybackTargetFor(database, SIZING_HORIZON_MONTHS),
    drafts: draftsOf(database, initiative.id),
  };
}

export function getSizing(database: DatabaseSync, featureId: string): SizingView {
  const loaded: Loaded = load(database, featureId);
  const drivers: DriverSizingView[] = [];
  for (const item of confirmedDrivers(loaded.map)) {
    drivers.push(driverView(loaded, item));
  }
  const costs: CostView[] = [];
  for (const line of loaded.costs) {
    costs.push({ line: line, factors: factorViews(loaded.values, { kind: "cost", id: line.id }, line.frame) });
  }
  return {
    featureId: featureId,
    horizonMonths: SIZING_HORIZON_MONTHS,
    paybackTarget: loaded.target,
    rollout: loaded.rollout,
    rolloutHistory: loaded.rolloutHistory,
    drivers: drivers,
    costs: costs,
    missing: gapsOf(loaded, drivers),
    citable: citableEvidence(database, loaded.initiative.id),
    product: loaded.today,
    fromZero: loaded.fromZero,
  };
}

export function runSizing(database: DatabaseSync, featureId: string): SizingResults {
  const loaded: Loaded = load(database, featureId);
  const ready: Ready | null = readyToRun(loaded, false);
  if (ready === null) {
    throw new ConflictError("The case can't run yet: set the rollout, and give every goal and cost its values");
  }
  const valuation: CompanyValuation | null = getCompanyValuation(database).current;
  return {
    scenarios: runFeatureCase(ready.shape, ready.inputs, valuation),
    paybackTarget: loaded.target,
    valuation: valuation,
  };
}

// Whether the step can be finished (journey-service.ts): nothing missing.
export function sizingGaps(database: DatabaseSync, featureId: string): SizingGap[] {
  return getSizing(database, featureId).missing;
}

// ---------- Building the views ----------

function draftsOf(database: DatabaseSync, initiativeId: string): { id: number; payload: SizingDraftProposal }[] {
  const drafts: { id: number; payload: SizingDraftProposal }[] = [];
  for (const suggestion of listSuggestions(database, initiativeId, null)) {
    if (suggestion.payload.kind === "sizing-draft" && suggestion.status !== "rejected") {
      drafts.push({ id: suggestion.id, payload: suggestion.payload });
    }
  }
  return drafts;
}

// The newest draft's suggested target for this driver, if any.
function suggestedTargetOf(drafts: { id: number; payload: SizingDraftProposal }[], lever: LeverId): DriverSizingView["suggestedTarget"] {
  let found: DriverSizingView["suggestedTarget"] = null;
  for (const draft of drafts) {
    for (const goal of draft.payload.goals) {
      if (goal.lever === lever && goal.target !== null) {
        found = { value: goal.target.value, byMonth: goal.target.byMonth, draftId: draft.id };
      }
    }
  }
  return found;
}

function confirmedDrivers(map: LeverMap): RankedLever[] {
  const confirmed: RankedLever[] = [];
  for (const item of map.ranked) {
    if (item.link !== null) {
      confirmed.push(item);
    }
  }
  return confirmed;
}

function driverView(loaded: Loaded, item: RankedLever): DriverSizingView {
  const lever: Lever = item.lever;
  const direction: LeverDirection = linkDirection(item);
  const unit: FactorUnit = factorUnitOfLever(lever.unit);
  const goal: DriverGoalRecord = loaded.goals.get(lever.id) ?? defaultGoal(lever.id, unit);
  const sized: SizedDriver = { input: lever.id, unit: unit, direction: direction, frame: goal.frame };
  const change: ScenarioValues | null = goalChange(sized, factorMap(loaded.values));
  const band: { low: Decimal; high: Decimal } = { low: lever.range.low, high: lever.range.high };
  const breakEven: BreakEvenView = breakEvenOf(loaded, sized, goal);
  return {
    lever: lever.id,
    direction: direction,
    leverUnit: lever.unit,
    unit: unit,
    today: lever.value,
    band: band,
    bandSource: lever.range.source,
    prize: prizeOf(loaded.map, item, direction),
    goal: goal,
    factors: factorViews(loaded.values, { kind: "driver", lever: lever.id }, goal.frame),
    change: change,
    landsAt: change === null ? null : landsAt(lever.value, direction, change),
    bandPlaces: change === null ? null : checkAgainstBand(lever.value, direction, band, change),
    breakEven: breakEven,
    breakEvenAssumesImmediate: breakEven.kind === "found" && goal.settleMonths === null,
    suggestedTarget: suggestedTargetOf(loaded.drafts, lever.id),
  };
}

function linkDirection(item: RankedLever): LeverDirection {
  if (item.link === null) {
    throw new Error(`"${item.lever.id}" isn't a confirmed driver`);
  }
  return item.link.direction;
}

function defaultGoal(lever: LeverId, unit: FactorUnit): DriverGoalRecord {
  return { lever: lever, frame: defaultDriverFrame(unit), frameSource: "default", settleMonths: null, bandReason: null, target: null, reason: "", changedOn: "", changedBy: "" };
}

function prizeOf(map: LeverMap, item: RankedLever, direction: LeverDirection): Decimal | null {
  if (map.netProfit === null) {
    return null;
  }
  const atEnd: Decimal = direction === "up" ? item.netProfitAtHigh : item.netProfitAtLow;
  return atEnd.minus(map.netProfit);
}

function landsAt(today: Decimal, direction: LeverDirection, change: ScenarioValues): ScenarioValues {
  function move(by: Decimal): Decimal {
    return direction === "up" ? today.plus(by) : today.minus(by);
  }
  return { pessimistic: move(change.pessimistic), base: move(change.base), optimistic: move(change.optimistic) };
}

function factorViews(records: FactorValuesRecord[], target: SizingTarget, frame: Frame): FactorView[] {
  const views: FactorView[] = [];
  for (const factor of frame.factors) {
    const revisions: FactorValuesRecord[] = [];
    for (const record of records) {
      if (sameTarget(record.target, target) && record.factorId === factor.id) {
        revisions.push(record);
      }
    }
    views.push({ factor: factor, current: revisions[revisions.length - 1] ?? null, history: revisions.slice(0, -1) });
  }
  return views;
}

// Every factor's newest values, by the node id the model reads them from.
function factorMap(records: FactorValuesRecord[]): Map<NodeId, ScenarioValues> {
  const map: Map<NodeId, ScenarioValues> = new Map<NodeId, ScenarioValues>();
  for (const record of records) {
    const node: NodeId = record.target.kind === "driver" ? goalFactorNode(record.target.lever, record.factorId) : costFactorNode(record.target.id, record.factorId);
    map.set(node, record.values);
  }
  return map;
}

function gapsOf(loaded: Loaded, drivers: DriverSizingView[]): SizingGap[] {
  const gaps: SizingGap[] = [];
  if (loaded.rollout === null) {
    gaps.push({ kind: "rollout" });
  }
  // A launch from zero runs on its plan: drivers are optional there
  // (PRD 08, R2), since the plan already says what the product does.
  if (drivers.length === 0 && !loaded.fromZero) {
    gaps.push({ kind: "no-drivers" });
  }
  for (const driver of drivers) {
    if (driver.goal.settleMonths === null) {
      gaps.push({ kind: "settle", lever: driver.lever });
    }
    for (const view of driver.factors) {
      if (view.current === null) {
        gaps.push({ kind: "factor", target: { kind: "driver", lever: driver.lever }, factorId: view.factor.id });
      }
    }
  }
  for (const line of loaded.costs) {
    if (line.kind === "one-off" && line.month === null) {
      gaps.push({ kind: "cost-month", id: line.id });
    }
    for (const view of factorViews(loaded.values, { kind: "cost", id: line.id }, line.frame)) {
      if (view.current === null) {
        gaps.push({ kind: "factor", target: { kind: "cost", id: line.id }, factorId: view.factor.id });
      }
    }
  }
  if (loaded.costs.length === 0) {
    gaps.push({ kind: "no-costs" });
  }
  for (const driver of drivers) {
    if (driver.bandPlaces !== null && hasBeyond(driver.bandPlaces) && (driver.goal.bandReason ?? "") === "") {
      gaps.push({ kind: "band-reason", lever: driver.lever });
    }
    if (driver.goal.target === null) {
      gaps.push({ kind: "target", lever: driver.lever });
    }
  }
  return gaps;
}

function hasBeyond(places: Record<ScenarioName, BandPlace>): boolean {
  return places.pessimistic === "beyond" || places.base === "beyond" || places.optimistic === "beyond";
}

// ---------- Running the model ----------

interface Ready {
  shape: FeatureShape;
  inputs: FeatureInputs;
}

// The case's shape and inputs, or null when something's missing. With
// `partial`, the goals and costs not yet complete are left out (the
// break-even of one driver runs before the others are sized) and a
// driver's missing transition counts as immediate.
function readyToRun(loaded: Loaded, partial: boolean): Ready | null {
  if (loaded.rollout === null || loaded.today === null) {
    return null;
  }
  const values: Map<NodeId, ScenarioValues> = factorMap(loaded.values);
  const drivers: SizedDriver[] = [];
  const settle: Map<NodeId, number> = new Map<NodeId, number>();
  for (const item of confirmedDrivers(loaded.map)) {
    const unit: FactorUnit = factorUnitOfLever(item.lever.unit);
    const goal: DriverGoalRecord = loaded.goals.get(item.lever.id) ?? defaultGoal(item.lever.id, unit);
    const sized: SizedDriver = { input: item.lever.id, unit: unit, direction: linkDirection(item), frame: goal.frame };
    const complete: boolean = goalChange(sized, values) !== null && goal.settleMonths !== null;
    if (!complete && !partial) {
      return null;
    }
    if (complete) {
      drivers.push(sized);
      settle.set(item.lever.id, goal.settleMonths ?? 0);
    }
  }
  const costs: CostLine[] = [];
  const costMonths: Map<string, CostMonths> = new Map<string, CostMonths>();
  for (const line of loaded.costs) {
    const complete: boolean = allValued(line, values) && (line.kind !== "one-off" || line.month !== null);
    if (!complete && !partial) {
      return null;
    }
    if (complete) {
      costs.push(costLineOf(line, SIZING_HORIZON_MONTHS));
      costMonths.set(line.id, { from: line.month ?? 1, until: line.endMonth });
    }
  }
  return {
    shape: { drivers: drivers, costs: costs, fromZero: loaded.fromZero },
    inputs: {
      product: loaded.today,
      rollout: { launchMonth: loaded.rollout.launchMonth, adoptionMonths: loaded.rollout.adoptionMonths, settleMonths: settle },
      factors: values,
      costMonths: costMonths,
      horizonMonths: SIZING_HORIZON_MONTHS,
    },
  };
}

function allValued(line: CostLineRecord, values: Map<NodeId, ScenarioValues>): boolean {
  for (const factor of line.frame.factors) {
    if (!values.has(costFactorNode(line.id, factor.id))) {
      return false;
    }
  }
  return true;
}

// The change in this driver that pays back by the payback target, with whatever
// else is already sized (FR6). Before the transition is set, the
// behaviour is taken to settle at once, and the screen says so.
function breakEvenOf(loaded: Loaded, driver: SizedDriver, goal: DriverGoalRecord): BreakEvenView {
  const ready: Ready | null = readyToRun(loaded, true);
  if (ready === null) {
    return loaded.rollout === null ? { kind: "needs-rollout" } : { kind: "cannot-run" };
  }
  if (ready.shape.costs.length === 0) {
    return { kind: "needs-costs" };
  }
  const drivers: SizedDriver[] = [];
  for (const other of ready.shape.drivers) {
    if (other.input !== driver.input) {
      drivers.push(other);
    }
  }
  drivers.push(driver);
  const settle: Map<NodeId, number> = new Map(ready.inputs.rollout.settleMonths);
  settle.set(driver.input, goal.settleMonths ?? 0);
  const inputs: FeatureInputs = {
    product: ready.inputs.product,
    rollout: { launchMonth: ready.inputs.rollout.launchMonth, adoptionMonths: ready.inputs.rollout.adoptionMonths, settleMonths: settle },
    factors: ready.inputs.factors,
    costMonths: ready.inputs.costMonths,
    horizonMonths: ready.inputs.horizonMonths,
  };
  try {
    return findDriverBreakEven({ drivers: drivers, costs: ready.shape.costs, fromZero: ready.shape.fromZero }, inputs, driver.input, loaded.target.month, searchUpTo(loaded, driver));
  } catch (error: unknown) {
    // A change that pushes a rate out of its bounds somewhere in the
    // search: no answer within reach.
    if (error instanceof ModelInputError) {
      return { kind: "out-of-reach" };
    }
    throw error;
  }
}

// The largest change worth searching: up to 100% for a rate that goes up,
// down to zero for anything that goes down, ten times today otherwise.
function searchUpTo(loaded: Loaded, driver: SizedDriver): Decimal {
  const today: Decimal = leverToday(loaded, driver.input);
  if (driver.direction === "down") {
    return today;
  }
  if (driver.unit === "rate") {
    return ONE.minus(today);
  }
  const ten: Decimal = decimalFromInteger(10);
  return today.isZero() ? ten : today.abs().times(ten);
}

function leverToday(loaded: Loaded, id: NodeId): Decimal {
  for (const item of loaded.map.ranked) {
    if (item.lever.id === id) {
      return item.lever.value;
    }
  }
  throw new Error(`No lever "${id}"`);
}

// ---------- What the PM changes ----------

export interface RolloutChange {
  launchMonth: number;
  adoptionMonths: number;
  reason: string;
}

export function setRollout(database: DatabaseSync, featureId: string, change: RolloutChange, by: User, today: IsoDate): SizingView {
  checkRollout(change.launchMonth, change.adoptionMonths);
  appendRollout(database, featureId, {
    launchMonth: change.launchMonth,
    adoptionMonths: change.adoptionMonths,
    source: "pm",
    reason: cleanReason(change.reason),
    changedOn: today,
    changedBy: by.name,
  });
  return getSizing(database, featureId);
}

export interface GoalChange {
  // null: back to the default frame (reach × effect).
  frame: Frame | null;
  settleMonths: number | null;
  reason: string;
}

// A driver's frame and transition. The band's reason is kept.
export function setDriverGoal(database: DatabaseSync, featureId: string, lever: LeverId, change: GoalChange, by: User, today: IsoDate): SizingView {
  const loaded: Loaded = load(database, featureId);
  const item: RankedLever = requireDriver(loaded, lever);
  const unit: FactorUnit = factorUnitOfLever(item.lever.unit);
  const frame: Frame = change.frame ?? defaultDriverFrame(unit);
  checkFrame(frame, { kind: "driver", unit: unit });
  if (change.settleMonths !== null) {
    checkMonths("The months for the behaviour to settle", change.settleMonths, 0);
  }
  const previous: DriverGoalRecord | undefined = loaded.goals.get(lever);
  appendDriverGoal(database, featureId, {
    lever: lever,
    frame: frame,
    frameSource: change.frame === null ? "default" : "pm",
    settleMonths: change.settleMonths,
    bandReason: previous?.bandReason ?? null,
    target: previous?.target ?? null,
    reason: cleanReason(change.reason),
    changedOn: today,
    changedBy: by.name,
  });
  return getSizing(database, featureId);
}

export interface TargetChange {
  value: Decimal;
  byMonth: number;
}

// The target the feature commits to for one driver: the analyst suggests
// it, the PM sets it (founder, 2026-12-02). It must move the driver the
// confirmed way from today.
export function setDriverTarget(database: DatabaseSync, featureId: string, lever: LeverId, change: TargetChange, by: User, today: IsoDate): SizingView {
  const loaded: Loaded = load(database, featureId);
  const item: RankedLever = requireDriver(loaded, lever);
  const direction: LeverDirection = linkDirection(item);
  const better: boolean = direction === "up" ? change.value.greaterThan(item.lever.value) : change.value.lessThan(item.lever.value);
  if (!better) {
    throw new ValidationError(direction === "up" ? "The target must be above today's value: the feature moves this metric up" : "The target must be below today's value: the feature moves this metric down");
  }
  if (factorUnitOfLever(item.lever.unit) === "rate" && (change.value.lessThan(ZERO) || change.value.greaterThan(ONE))) {
    throw new ValidationError("A rate's target must be between 0% and 100%");
  }
  checkMonths("The target's month", change.byMonth, 1);
  const goal: DriverGoalRecord = loaded.goals.get(lever) ?? defaultGoal(lever, factorUnitOfLever(item.lever.unit));
  appendDriverGoal(database, featureId, {
    lever: lever,
    frame: goal.frame,
    frameSource: goal.frameSource,
    settleMonths: goal.settleMonths,
    bandReason: goal.bandReason,
    target: { value: change.value, byMonth: change.byMonth, setBy: by.name, setOn: today },
    reason: "Target set",
    changedOn: today,
    changedBy: by.name,
  });
  return getSizing(database, featureId);
}

// Why a goal goes beyond what the product has shown (R18).
export function setBandReason(database: DatabaseSync, featureId: string, lever: LeverId, reason: string, by: User, today: IsoDate): SizingView {
  const loaded: Loaded = load(database, featureId);
  const item: RankedLever = requireDriver(loaded, lever);
  const clean: string = requiredReason(reason, "Say why the goal can go beyond what the product has shown");
  const goal: DriverGoalRecord = loaded.goals.get(lever) ?? defaultGoal(lever, factorUnitOfLever(item.lever.unit));
  appendDriverGoal(database, featureId, {
    lever: lever,
    frame: goal.frame,
    frameSource: goal.frameSource,
    settleMonths: goal.settleMonths,
    bandReason: clean,
    target: goal.target,
    reason: clean,
    changedOn: today,
    changedBy: by.name,
  });
  return getSizing(database, featureId);
}

export interface CostChange {
  // null: a new line.
  id: string | null;
  name: string;
  kind: CostKind;
  frame: Frame;
  // A one-off's month, or a monthly cost's first month (null: month 1).
  month: number | null;
  // A monthly cost's last month (null: to the end of the case).
  endMonth: number | null;
  reason: string;
}

export function setCostLine(database: DatabaseSync, featureId: string, change: CostChange, by: User, today: IsoDate): SizingView {
  writeCostLine(database, featureId, change, "pm", by.name, today);
  return getSizing(database, featureId);
}

export function removeCostLine(database: DatabaseSync, featureId: string, id: string, reason: string, by: User, today: IsoDate): SizingView {
  const line: CostLineRecord = requireCost(readCostLines(database, featureId), id);
  appendCostLine(database, featureId, {
    id: line.id,
    name: line.name,
    kind: line.kind,
    frame: line.frame,
    month: line.month,
    endMonth: line.endMonth,
    removed: true,
    source: "pm",
    reason: cleanReason(reason),
    changedOn: today,
    changedBy: by.name,
  });
  return getSizing(database, featureId);
}

export interface ValuesChange {
  values: ScenarioValues;
  confidence: Confidence;
  reason: string;
  cites: number[];
}

// A factor's three values, typed by the PM (R14, R16).
export function setFactorValues(
  database: DatabaseSync,
  featureId: string,
  target: SizingTarget,
  factorId: string,
  change: ValuesChange,
  by: User,
  today: IsoDate,
): SizingView {
  writeValues(database, featureId, target, factorId, change, "manual", by.name, by.name, today);
  return getSizing(database, featureId);
}

// ---------- The analyst's proposals, once the PM accepts ----------
// Called by the inbox (inbox-service.ts) inside its transaction.

export function applyRolloutProposal(database: DatabaseSync, featureId: string, payload: RolloutProposal, owner: string, today: IsoDate): void {
  checkRollout(payload.launchMonth, payload.adoptionMonths);
  appendRollout(database, featureId, {
    launchMonth: payload.launchMonth,
    adoptionMonths: payload.adoptionMonths,
    source: "analyst",
    reason: payload.rationale,
    changedOn: today,
    changedBy: owner,
  });
}

export function applyFrameProposal(database: DatabaseSync, featureId: string, payload: FrameProposal, owner: string, today: IsoDate): void {
  const loaded: Loaded = load(database, featureId);
  const item: RankedLever = requireDriver(loaded, payload.lever);
  const unit: FactorUnit = factorUnitOfLever(item.lever.unit);
  checkFrame({ factors: payload.factors }, { kind: "driver", unit: unit });
  const previous: DriverGoalRecord | undefined = loaded.goals.get(payload.lever);
  appendDriverGoal(database, featureId, {
    lever: payload.lever,
    frame: { factors: payload.factors },
    frameSource: "analyst",
    settleMonths: previous?.settleMonths ?? null,
    bandReason: previous?.bandReason ?? null,
    target: previous?.target ?? null,
    reason: payload.why,
    changedOn: today,
    changedBy: owner,
  });
}

export function applyGoalProposal(database: DatabaseSync, featureId: string, payload: GoalProposal, owner: string, today: IsoDate): void {
  const loaded: Loaded = load(database, featureId);
  const item: RankedLever = requireDriver(loaded, payload.lever);
  const goal: DriverGoalRecord = loaded.goals.get(payload.lever) ?? defaultGoal(payload.lever, factorUnitOfLever(item.lever.unit));
  for (const proposed of payload.factors) {
    if (!goal.frame.factors.some((factor: Factor): boolean => factor.id === proposed.factorId)) {
      throw new ConflictError(`The goal's frame has no factor "${proposed.factorId}" any more: dismiss this card and ask for a new one`);
    }
  }
  for (const proposed of payload.factors) {
    writeValues(
      database,
      featureId,
      { kind: "driver", lever: payload.lever },
      proposed.factorId,
      { values: proposed.values, confidence: payload.confidence, reason: proposed.why.trim() === "" ? payload.rationale : proposed.why, cites: payload.cites },
      "AI suggestion",
      owner,
      owner,
      today,
    );
  }
  if (payload.settleMonths !== null) {
    appendDriverGoal(database, featureId, {
      lever: goal.lever,
      frame: goal.frame,
      frameSource: goal.frameSource,
      settleMonths: payload.settleMonths,
      bandReason: goal.bandReason,
      target: goal.target,
      reason: payload.rationale,
      changedOn: today,
      changedBy: owner,
    });
  }
}

export function applyCostProposal(database: DatabaseSync, featureId: string, payload: CostProposal, owner: string, today: IsoDate): void {
  const id: string = writeCostLine(
    database,
    featureId,
    { id: null, name: payload.name, kind: payload.costKind, frame: { factors: payload.factors }, month: payload.month, endMonth: payload.endMonth, reason: payload.rationale },
    "analyst",
    owner,
    today,
  );
  for (const proposed of payload.values) {
    writeValues(
      database,
      featureId,
      { kind: "cost", id: id },
      proposed.factorId,
      { values: proposed.values, confidence: payload.confidence, reason: proposed.why.trim() === "" ? payload.rationale : proposed.why, cites: [] },
      "AI suggestion",
      owner,
      owner,
      today,
    );
  }
}

// Checks a proposal before it waits for the PM, so a broken frame or an
// unknown driver is refused when Claude sends it, not when the PM clicks.
export function checkSizingProposal(
  database: DatabaseSync,
  featureId: string,
  payload: FrameProposal | GoalProposal | CostProposal | RolloutProposal | SizingDraftProposal,
): void {
  switch (payload.kind) {
    case "sizing-draft":
      checkDraft(database, featureId, payload);
      return;
    case "sizing-rollout":
      checkRollout(payload.launchMonth, payload.adoptionMonths);
      return;
    // The driver may not be confirmed yet (the analyst can propose ahead of
    // the PM); accepting needs it confirmed (applyFrameProposal).
    case "sizing-frame":
      checkFrame({ factors: payload.factors }, { kind: "driver", unit: factorUnitOfLever(LEVERS[payload.lever].unit) });
      return;
    case "sizing-goal": {
      for (const proposed of payload.factors) {
        checkOrder(proposed.values);
      }
      checkCites(database, featureId, payload.cites, true);
      return;
    }
    case "sizing-cost":
      checkFrame({ factors: payload.factors }, { kind: "cost" });
      for (const proposed of payload.values) {
        checkOrder(proposed.values);
      }
      return;
  }
}

// ---------- Writing, with the checks ----------

function writeCostLine(database: DatabaseSync, featureId: string, change: CostChange, source: SizingSource, by: string, today: IsoDate): string {
  const name: string = change.name.trim();
  if (name === "") {
    throw new ValidationError("Name the cost");
  }
  checkFrame(change.frame, { kind: "cost" });
  if (change.kind === "one-off") {
    if (change.month === null) {
      throw new ValidationError("Say in which month the one-off cost lands");
    }
    checkMonths("The one-off cost's month", change.month, 1);
  }
  if (change.kind === "monthly") {
    if (change.month !== null) {
      checkMonths("The monthly cost's first month", change.month, 1);
    }
    if (change.endMonth !== null) {
      checkMonths("The monthly cost's last month", change.endMonth, 1);
      if (change.endMonth < (change.month ?? 1)) {
        throw new ValidationError("A monthly cost's last month can't come before its first");
      }
    }
  }
  const lines: CostLineRecord[] = readCostLines(database, featureId);
  if (change.id !== null) {
    requireCost(lines, change.id);
  }
  const id: string = change.id ?? newCostId(name, lines);
  appendCostLine(database, featureId, {
    id: id,
    name: name,
    kind: change.kind,
    frame: change.frame,
    month: change.kind === "per-customer" ? null : change.month,
    endMonth: change.kind === "monthly" ? change.endMonth : null,
    removed: false,
    source: source,
    reason: cleanReason(change.reason),
    changedOn: today,
    changedBy: by,
  });
  return id;
}

function writeValues(
  database: DatabaseSync,
  featureId: string,
  target: SizingTarget,
  factorId: string,
  change: ValuesChange,
  source: "manual" | "AI suggestion",
  owner: string,
  by: string,
  today: IsoDate,
): void {
  const factor: Factor = requireFactor(database, featureId, target, factorId);
  checkOrder(change.values);
  checkValueRange(factor, change.values);
  const reason: string = cleanReason(change.reason);
  if (reason === "" && change.cites.length === 0) {
    throw new ValidationError("Say what these values rest on: cite an evidence card or write a reason");
  }
  checkCites(database, featureId, change.cites, source === "AI suggestion");
  appendFactorValues(database, featureId, {
    target: target,
    factorId: factorId,
    values: change.values,
    confidence: change.confidence,
    source: source,
    owner: owner,
    reason: reason,
    cites: change.cites,
    changedOn: today,
    changedBy: by,
  });
}

function requireFactor(database: DatabaseSync, featureId: string, target: SizingTarget, factorId: string): Factor {
  let frame: Frame;
  if (target.kind === "driver") {
    const loaded: Loaded = load(database, featureId);
    const item: RankedLever = requireDriver(loaded, target.lever);
    frame = (loaded.goals.get(target.lever) ?? defaultGoal(target.lever, factorUnitOfLever(item.lever.unit))).frame;
  } else {
    frame = requireCost(activeCosts(readCostLines(database, featureId)), target.id).frame;
  }
  for (const factor of frame.factors) {
    if (factor.id === factorId) {
      return factor;
    }
  }
  throw new NotFoundError(`No factor "${factorId}" in this frame`);
}

function requireDriver(loaded: Loaded, lever: LeverId): RankedLever {
  for (const item of confirmedDrivers(loaded.map)) {
    if (item.lever.id === lever) {
      return item;
    }
  }
  throw new NotFoundError(`"${lever}" isn't one of this feature's confirmed drivers`);
}

function requireCost(lines: CostLineRecord[], id: string): CostLineRecord {
  for (const line of lines) {
    if (line.id === id && !line.removed) {
      return line;
    }
  }
  throw new NotFoundError(`No cost line "${id}"`);
}

function activeCosts(lines: CostLineRecord[]): CostLineRecord[] {
  const active: CostLineRecord[] = [];
  for (const line of lines) {
    if (!line.removed) {
      active.push(line);
    }
  }
  return active;
}

// "Squad (with payroll)" → "squadWithPayroll", unique among the lines.
function newCostId(name: string, lines: CostLineRecord[]): string {
  const words: string[] = name.normalize("NFD").replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(/\s+/);
  let base: string = "";
  for (const word of words) {
    if (word === "") {
      continue;
    }
    base += base === "" ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }
  if (base === "" || !/^[a-zA-Z]/.test(base)) {
    base = `cost${base}`;
  }
  base = base.slice(0, 30);
  let id: string = base;
  let count: number = 2;
  while (lines.some((line: CostLineRecord): boolean => line.id === id)) {
    id = `${base}${count}`;
    count += 1;
  }
  return id;
}

// Evidence cards accepted for this feature, by suggestion id.
function citableEvidence(database: DatabaseSync, initiativeId: string): number[] {
  const ids: number[] = [];
  for (const suggestion of listSuggestions(database, initiativeId, "accepted")) {
    if (suggestion.payload.kind === "driver-evidence") {
      ids.push(suggestion.id);
    }
  }
  return ids;
}

// The analyst's goal may cite evidence still waiting beside it; values the
// PM types cite only evidence they accepted.
function checkCites(database: DatabaseSync, featureId: string, cites: number[], pendingAllowed: boolean): void {
  if (cites.length === 0) {
    return;
  }
  const initiativeId: string = getFeature(database, featureId).feature.initiativeId;
  const accepted: number[] = citableEvidence(database, initiativeId);
  const pending: number[] = [];
  if (pendingAllowed) {
    for (const suggestion of listSuggestions(database, initiativeId, "pending")) {
      if (suggestion.payload.kind === "driver-evidence") {
        pending.push(suggestion.id);
      }
    }
  }
  for (const id of cites) {
    if (!accepted.includes(id) && !pending.includes(id)) {
      throw new ValidationError(`Card ${id} isn't evidence for this feature`);
    }
  }
}

function checkFrame(frame: Frame, target: { kind: "driver"; unit: FactorUnit } | { kind: "cost" }): void {
  const problems: string[] = frameProblems(frame, target);
  if (problems.length > 0) {
    throw new ValidationError(problems.join("; "));
  }
}

function checkRollout(launchMonth: number, adoptionMonths: number): void {
  checkMonths("The launch month", launchMonth, 1);
  checkMonths("The months to full adoption", adoptionMonths, 0);
}

function checkMonths(label: string, months: number, least: number): void {
  if (!Number.isInteger(months) || months < least || months > SIZING_HORIZON_MONTHS) {
    throw new ValidationError(`${label} must be a whole number from ${least} to ${SIZING_HORIZON_MONTHS}`);
  }
}

// The base sits between the other two (either way round: a pessimistic
// cost is the higher one).
function checkOrder(values: ScenarioValues): void {
  const rising: boolean = values.pessimistic.lessThanOrEqualTo(values.base) && values.base.lessThanOrEqualTo(values.optimistic);
  const falling: boolean = values.pessimistic.greaterThanOrEqualTo(values.base) && values.base.greaterThanOrEqualTo(values.optimistic);
  if (!rising && !falling) {
    throw new ValidationError("The base value must sit between the pessimistic and optimistic values");
  }
}

// A share runs from 0% to 100%; nothing a goal or cost multiplies is
// negative (the driver's direction gives the sign).
function checkValueRange(factor: Factor, values: ScenarioValues): void {
  const list: Decimal[] = [values.pessimistic, values.base, values.optimistic];
  for (const value of list) {
    if (value.lessThan(ZERO)) {
      throw new ValidationError(`"${factor.name}" can't be negative: the driver's direction already says which way it moves`);
    }
    if (factor.unit === "share" && value.greaterThan(ONE)) {
      throw new ValidationError(`"${factor.name}" is a share: from 0% to 100%`);
    }
  }
}

function cleanReason(reason: string): string {
  const clean: string = reason.trim();
  if (clean.length > MAX_REASON_LENGTH) {
    throw new ValidationError(`Keep the reason under ${MAX_REASON_LENGTH} characters`);
  }
  return clean;
}

function requiredReason(reason: string, message: string): string {
  const clean: string = cleanReason(reason);
  if (clean === "") {
    throw new ValidationError(message);
  }
  return clean;
}

function sameTarget(a: SizingTarget, b: SizingTarget): boolean {
  if (a.kind === "driver" && b.kind === "driver") {
    return a.lever === b.lever;
  }
  if (a.kind === "cost" && b.kind === "cost") {
    return a.id === b.id;
  }
  return false;
}

// ---------- The analyst's first draft (founder, 2026-12-02) ----------

// The draft's own frame for a goal, or the standard one.
export function draftFrame(goal: DraftGoal): Frame {
  if (goal.factors === null) {
    return defaultDriverFrame(factorUnitOfLever(LEVERS[goal.lever].unit));
  }
  return { factors: goal.factors };
}

// Values the PM typed over the draft before keeping it. A draft cost not
// yet kept has no id: the browser names it "draft<n>", n its position in
// the draft.
export interface DraftOverride {
  target: SizingTarget;
  factorId: string;
  values: ScenarioValues;
}

export function draftCostId(index: number): string {
  return `draft${index}`;
}

// Checked when Claude sends it: every frame valid, every factor valued, in
// order, and every cited card evidence for this feature.
function checkDraft(database: DatabaseSync, featureId: string, draft: SizingDraftProposal): void {
  if (draft.rollout !== null) {
    checkRollout(draft.rollout.launchMonth, draft.rollout.adoptionMonths);
  }
  for (const goal of draft.goals) {
    const frame: Frame = draftFrame(goal);
    checkFrame(frame, { kind: "driver", unit: factorUnitOfLever(LEVERS[goal.lever].unit) });
    checkMonths("The months for the behaviour to settle", goal.settleMonths, 0);
    checkValuesCoverFrame(frame, goal.values);
    checkCites(database, featureId, goal.cites, true);
  }
  for (const cost of draft.costs) {
    checkFrame({ factors: cost.factors }, { kind: "cost" });
    checkValuesCoverFrame({ factors: cost.factors }, cost.values);
    if (cost.costKind === "one-off") {
      if (cost.month === null) {
        throw new ValidationError(`Say in which month the one-off cost "${cost.name}" lands`);
      }
      checkMonths("The one-off cost's month", cost.month, 1);
    }
  }
}

function checkValuesCoverFrame(frame: Frame, values: FactorProposal[]): void {
  for (const factor of frame.factors) {
    const proposed: FactorProposal | undefined = values.find((item: FactorProposal): boolean => item.factorId === factor.id);
    if (proposed === undefined) {
      throw new ValidationError(`The draft has no values for "${factor.id}"`);
    }
    checkOrder(proposed.values);
    checkValueRange(factor, proposed.values);
  }
}

// Keeping the draft fills only what the PM hasn't set: the rollout if
// there's none, each confirmed driver's frame if it's still the standard
// one with no values, its transition if unset, each factor with no value
// (the PM's typed values over the draft first), and each cost whose name
// isn't there yet. Goals for drivers the PM didn't confirm are left out.
// Called by the inbox inside its transaction.
export function keepDraft(
  database: DatabaseSync,
  featureId: string,
  draft: SizingDraftProposal,
  overrides: DraftOverride[],
  owner: string,
  today: IsoDate,
  // The draft's costs the PM left out, by position (founder, 2026-12-02).
  skippedCosts: number[] = [],
): void {
  const loaded: Loaded = load(database, featureId);
  if (draft.rollout !== null && loaded.rollout === null) {
    appendRollout(database, featureId, {
      launchMonth: draft.rollout.launchMonth,
      adoptionMonths: draft.rollout.adoptionMonths,
      source: "analyst",
      reason: draft.rationale,
      changedOn: today,
      changedBy: owner,
    });
  }
  for (const goal of draft.goals) {
    keepDraftGoal(database, featureId, loaded, goal, draft, overrides, owner, today);
  }
  let index: number = 0;
  for (const cost of draft.costs) {
    if (!skippedCosts.includes(index)) {
      keepDraftCost(database, featureId, loaded, cost, index, draft, overrides, owner, today);
    }
    index += 1;
  }
}

function keepDraftGoal(
  database: DatabaseSync,
  featureId: string,
  loaded: Loaded,
  goal: DraftGoal,
  draft: SizingDraftProposal,
  overrides: DraftOverride[],
  owner: string,
  today: IsoDate,
): void {
  const item: RankedLever | undefined = confirmedDrivers(loaded.map).find((ranked: RankedLever): boolean => ranked.lever.id === goal.lever);
  if (item === undefined) {
    return;
  }
  const target: SizingTarget = { kind: "driver", lever: goal.lever };
  const current: DriverGoalRecord = loaded.goals.get(goal.lever) ?? defaultGoal(goal.lever, factorUnitOfLever(item.lever.unit));
  const valued: boolean = hasAnyValue(loaded.values, target);
  const takeFrame: boolean = goal.factors !== null && current.frameSource === "default" && !valued;
  const frame: Frame = takeFrame ? draftFrame(goal) : current.frame;
  if (takeFrame || current.settleMonths === null || current.reason !== draft.rationale) {
    appendDriverGoal(database, featureId, {
      lever: goal.lever,
      frame: frame,
      frameSource: takeFrame ? "analyst" : current.frameSource,
      settleMonths: current.settleMonths ?? goal.settleMonths,
      bandReason: current.bandReason,
      target: current.target,
      reason: draft.rationale,
      changedOn: today,
      changedBy: owner,
    });
  }
  for (const factor of frame.factors) {
    if (hasValue(loaded.values, target, factor.id)) {
      continue;
    }
    const proposed: FactorProposal | undefined = goal.values.find((value: FactorProposal): boolean => value.factorId === factor.id);
    const typed: DraftOverride | undefined = findOverride(overrides, target, factor.id);
    const values: ScenarioValues | null = typed?.values ?? proposed?.values ?? null;
    if (values === null) {
      continue;
    }
    writeValues(database, featureId, target, factor.id, draftChange(values, typed !== undefined, goal.cites, draft, proposed?.why ?? ""), "AI suggestion", owner, owner, today);
  }
}

function keepDraftCost(
  database: DatabaseSync,
  featureId: string,
  loaded: Loaded,
  cost: DraftCost,
  index: number,
  draft: SizingDraftProposal,
  overrides: DraftOverride[],
  owner: string,
  today: IsoDate,
): void {
  if (loaded.costs.some((line: CostLineRecord): boolean => line.name.trim().toLowerCase() === cost.name.trim().toLowerCase())) {
    return;
  }
  const id: string = writeCostLine(
    database,
    featureId,
    { id: null, name: cost.name, kind: cost.costKind, frame: { factors: cost.factors }, month: cost.month, endMonth: cost.endMonth, reason: draft.rationale },
    "analyst",
    owner,
    today,
  );
  for (const factor of cost.factors) {
    const proposed: FactorProposal | undefined = cost.values.find((value: FactorProposal): boolean => value.factorId === factor.id);
    const typed: DraftOverride | undefined = findOverride(overrides, { kind: "cost", id: draftCostId(index) }, factor.id);
    const values: ScenarioValues | null = typed?.values ?? proposed?.values ?? null;
    if (values !== null) {
      writeValues(database, featureId, { kind: "cost", id: id }, factor.id, draftChange(values, typed !== undefined, [], draft, proposed?.why ?? ""), "AI suggestion", owner, owner, today);
    }
  }
}

// A value kept from the draft says only where it came from: the draft's
// reasoning is kept once, on the goal (and on the draft card), not on every
// factor (founder, 2026-12-02: the same paragraph showed under each value).
export const FROM_DRAFT: string = "From the analyst's draft";
export const ADAPTED_FROM_DRAFT: string = "Adapted from the analyst's draft";

// The value's reason is the analyst's one-sentence why for that factor
// (founder, 2026-12-02), marked as the draft's, so the screen shows it
// behind the value's "?" and the PM can rewrite it.
function draftChange(values: ScenarioValues, adapted: boolean, cites: number[], draft: SizingDraftProposal, why: string): ValuesChange {
  const label: string = adapted ? ADAPTED_FROM_DRAFT : FROM_DRAFT;
  return { values: values, confidence: draft.confidence, reason: why.trim() === "" ? label : `${label}: ${why.trim()}`, cites: cites };
}

function findOverride(overrides: DraftOverride[], target: SizingTarget, factorId: string): DraftOverride | undefined {
  return overrides.find((item: DraftOverride): boolean => sameTarget(item.target, target) && item.factorId === factorId);
}

function hasValue(records: FactorValuesRecord[], target: SizingTarget, factorId: string): boolean {
  return records.some((record: FactorValuesRecord): boolean => sameTarget(record.target, target) && record.factorId === factorId);
}

function hasAnyValue(records: FactorValuesRecord[], target: SizingTarget): boolean {
  return records.some((record: FactorValuesRecord): boolean => sameTarget(record.target, target));
}

