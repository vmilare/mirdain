import type { ScenarioValues } from "../../src/domain/assumption.ts";
import type { Factor, FactorValuesRecord, Frame, SizingTarget } from "../../src/domain/sizing.ts";
import type { DraftCost, DraftGoal, FactorProposal, SizingDraftProposal } from "../../src/domain/suggestion.ts";
import { decimalFromString } from "../../src/model/decimal.ts";
import type { Decimal } from "../../src/model/decimal.ts";
import type { NodeId } from "../../src/model/engine/tree.ts";
import { SCENARIO_NAMES } from "../../src/model/scenarios.ts";
import type { ScenarioName } from "../../src/model/scenarios.ts";
import { checkAgainstBand, goalChange } from "../../src/model/sizing/feature-case.ts";
import type { Band, BandPlace } from "../../src/model/sizing/feature-case.ts";
import { costFactorNode, goalFactorNode } from "../../src/model/sizing/feature-tree.ts";
import type { CostView, DriverSizingView, FactorView, SizingView } from "../../src/service/sizing-service.ts";
import type { SizingExplored } from "./sizing-what-if.ts";
import type { Wire } from "./wire.ts";

// The analyst's first draft, laid over the saved sizing (founder,
// 2026-12-02): what the PM sees before keeping it. It fills only the gaps,
// exactly as keeping it does on the server (sizing-service.ts, keepDraft):
// the rollout if there's none, a driver's frame if it's still the standard
// one with no values, its transition if unset, each factor with no value,
// each cost whose name isn't there yet. Nothing here is saved.

// What came from the draft, so the screen can show it in the suggested look
// and send the PM's changes back with it.
export interface Drafted {
  view: Wire<SizingView>;
  rollout: boolean;
  frames: Set<string>;
  settle: Set<string>;
  // Every drafted factor by node id, with where it hangs.
  factors: Map<NodeId, { target: SizingTarget; factorId: string }>;
  costs: Set<string>;
  // Drafted costs the PM left out ("draft<n>" ids): shown, not counted.
  skipped: Set<string>;
}

export function draftCostId(index: number): string {
  return `draft${index}`;
}

// `skipped`: positions of the draft's costs the PM left out; they stay on
// screen (to be ticked back in) but out of the result.
export function applyDraft(view: Wire<SizingView>, draft: Wire<SizingDraftProposal>, skipped: Set<number>): Drafted {
  const drafted: Drafted = { view: view, rollout: false, frames: new Set(), settle: new Set(), factors: new Map(), costs: new Set(), skipped: new Set() };
  let rollout: Wire<SizingView>["rollout"] = view.rollout;
  if (rollout === null && draft.rollout !== null) {
    rollout = { launchMonth: draft.rollout.launchMonth, adoptionMonths: draft.rollout.adoptionMonths, source: "analyst", reason: draft.rationale, changedOn: "", changedBy: "" };
    drafted.rollout = true;
  }
  const drivers: Wire<DriverSizingView>[] = [];
  for (const driver of view.drivers) {
    const goal: Wire<DraftGoal> | undefined = draft.goals.find((item: Wire<DraftGoal>): boolean => item.lever === driver.lever);
    drivers.push(goal === undefined ? driver : draftedDriver(driver, goal, draft, drafted));
  }
  const costs: Wire<CostView>[] = view.costs.slice();
  let index: number = 0;
  for (const cost of draft.costs) {
    const taken: boolean = view.costs.some((line: Wire<CostView>): boolean => line.line.name.trim().toLowerCase() === cost.name.trim().toLowerCase());
    if (!taken) {
      costs.push(draftedCost(cost, index, draft, drafted));
      if (skipped.has(index)) {
        drafted.skipped.add(draftCostId(index));
      }
    }
    index += 1;
  }
  drafted.view = {
    featureId: view.featureId,
    horizonMonths: view.horizonMonths,
    paybackTarget: view.paybackTarget,
    rollout: rollout,
    rolloutHistory: view.rolloutHistory,
    drivers: drivers,
    costs: costs,
    missing: view.missing,
    citable: view.citable,
    product: view.product,
    fromZero: view.fromZero,
  };
  return drafted;
}

function draftedDriver(driver: Wire<DriverSizingView>, goal: Wire<DraftGoal>, draft: Wire<SizingDraftProposal>, drafted: Drafted): Wire<DriverSizingView> {
  const valued: boolean = driver.factors.some((view: Wire<FactorView>): boolean => view.current !== null);
  const takeFrame: boolean = goal.factors !== null && driver.goal.frameSource === "default" && !valued;
  const frame: Wire<Frame> = takeFrame && goal.factors !== null ? { factors: goal.factors } : driver.goal.frame;
  if (takeFrame) {
    drafted.frames.add(driver.lever);
  }
  let settle: number | null = driver.goal.settleMonths;
  if (settle === null) {
    settle = goal.settleMonths;
    drafted.settle.add(driver.lever);
  }
  const target: SizingTarget = { kind: "driver", lever: driver.lever };
  const factors: Wire<FactorView>[] = [];
  for (const factor of frame.factors) {
    const saved: Wire<FactorView> | undefined = driver.factors.find((view: Wire<FactorView>): boolean => view.factor.id === factor.id);
    if (saved !== undefined && saved.current !== null) {
      factors.push(saved);
      continue;
    }
    const proposed: Wire<FactorProposal> | undefined = goal.values.find((value: Wire<FactorProposal>): boolean => value.factorId === factor.id);
    if (proposed === undefined) {
      factors.push({ factor: factor, current: null, history: [] });
      continue;
    }
    drafted.factors.set(goalFactorNode(driver.lever, factor.id), { target: target, factorId: factor.id });
    factors.push({ factor: factor, current: draftRecord(target, factor.id, proposed.values, goal.cites, draft, proposed.why), history: [] });
  }
  return {
    lever: driver.lever,
    direction: driver.direction,
    leverUnit: driver.leverUnit,
    unit: driver.unit,
    today: driver.today,
    band: driver.band,
    bandSource: driver.bandSource,
    prize: driver.prize,
    goal: {
      lever: driver.goal.lever,
      frame: frame,
      frameSource: takeFrame ? "analyst" : driver.goal.frameSource,
      settleMonths: settle,
      bandReason: driver.goal.bandReason,
      target: driver.goal.target,
      reason: driver.goal.reason,
      changedOn: driver.goal.changedOn,
      changedBy: driver.goal.changedBy,
    },
    factors: factors,
    change: driver.change,
    landsAt: driver.landsAt,
    bandPlaces: driver.bandPlaces,
    breakEven: driver.breakEven,
    breakEvenAssumesImmediate: driver.breakEvenAssumesImmediate,
    suggestedTarget: goal.target === null ? driver.suggestedTarget : { value: goal.target.value, byMonth: goal.target.byMonth, draftId: 0 },
  };
}

function draftedCost(cost: Wire<DraftCost>, index: number, draft: Wire<SizingDraftProposal>, drafted: Drafted): Wire<CostView> {
  const id: string = draftCostId(index);
  const target: SizingTarget = { kind: "cost", id: id };
  drafted.costs.add(id);
  const factors: Wire<FactorView>[] = [];
  for (const factor of cost.factors) {
    const proposed: Wire<FactorProposal> | undefined = cost.values.find((value: Wire<FactorProposal>): boolean => value.factorId === factor.id);
    if (proposed !== undefined) {
      drafted.factors.set(costFactorNode(id, factor.id), { target: target, factorId: factor.id });
    }
    factors.push({ factor: factor, current: proposed === undefined ? null : draftRecord(target, factor.id, proposed.values, [], draft, proposed.why), history: [] });
  }
  return {
    line: { id: id, name: cost.name, kind: cost.costKind, frame: { factors: cost.factors }, month: cost.month, endMonth: cost.endMonth, removed: false, source: "analyst", reason: draft.rationale, changedOn: "", changedBy: "" },
    factors: factors,
  };
}

function draftRecord(target: SizingTarget, factorId: string, values: Wire<ScenarioValues>, cites: number[], draft: Wire<SizingDraftProposal>, why: string): Wire<FactorValuesRecord> {
  return { target: target, factorId: factorId, values: values, confidence: draft.confidence, source: "AI suggestion", owner: "", reason: why, cites: cites, changedOn: "", changedBy: "" };
}

// ---------- Where each goal lands, live ----------

// Each driver's change, landing and band check from the values on screen
// (saved, drafted, or being typed), computed by the model's own functions,
// so the band strip moves as the PM types.
export function withLiveLanding(view: Wire<SizingView>, explored: SizingExplored): Wire<SizingView> {
  const drivers: Wire<DriverSizingView>[] = [];
  for (const driver of view.drivers) {
    drivers.push(liveDriver(driver, explored));
  }
  return {
    featureId: view.featureId,
    horizonMonths: view.horizonMonths,
    paybackTarget: view.paybackTarget,
    rollout: view.rollout,
    rolloutHistory: view.rolloutHistory,
    drivers: drivers,
    costs: view.costs,
    missing: view.missing,
    citable: view.citable,
    product: view.product,
    fromZero: view.fromZero,
  };
}

function liveDriver(driver: Wire<DriverSizingView>, explored: SizingExplored): Wire<DriverSizingView> {
  const values: Map<NodeId, ScenarioValues> = new Map<NodeId, ScenarioValues>();
  for (const view of driver.factors) {
    const node: NodeId = goalFactorNode(driver.lever, view.factor.id);
    const shown: Wire<ScenarioValues> | undefined = explored.get(node) ?? view.current?.values;
    if (shown !== undefined) {
      values.set(node, decimalsOf(shown));
    }
  }
  const change: ScenarioValues | null = goalChange({ input: driver.lever, unit: driver.unit, direction: driver.direction, frame: framed(driver) }, values);
  // `{ ...driver, field: value }` copies every field of the driver, then
  // replaces the three this function computes; the saved view is untouched.
  if (change === null) {
    return { ...driver, change: null, landsAt: null, bandPlaces: null };
  }
  const today: Decimal = decimalFromString(driver.today);
  const band: Band = { low: decimalFromString(driver.band.low), high: decimalFromString(driver.band.high) };
  const places: Record<ScenarioName, BandPlace> = checkAgainstBand(today, driver.direction, band, change);
  const landsAt: Wire<ScenarioValues> = { pessimistic: "", base: "", optimistic: "" };
  const changeText: Wire<ScenarioValues> = { pessimistic: "", base: "", optimistic: "" };
  for (const name of SCENARIO_NAMES) {
    changeText[name] = change[name].toString();
    landsAt[name] = (driver.direction === "up" ? today.plus(change[name]) : today.minus(change[name])).toString();
  }
  return { ...driver, change: changeText, landsAt: landsAt, bandPlaces: places };
}

function framed(driver: Wire<DriverSizingView>): Frame {
  const factors: Factor[] = [];
  for (const factor of driver.goal.frame.factors) {
    factors.push({ id: factor.id, name: factor.name, unit: factor.unit, why: factor.why });
  }
  return { factors: factors };
}

function decimalsOf(values: Wire<ScenarioValues>): ScenarioValues {
  return { pessimistic: decimalFromString(values.pessimistic), base: decimalFromString(values.base), optimistic: decimalFromString(values.optimistic) };
}
