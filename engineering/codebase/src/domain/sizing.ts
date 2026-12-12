import type { Confidence, IsoDate, ScenarioValues } from "./assumption.ts";
import type { LeverId } from "./levers.ts";
import type { Decimal } from "../model/decimal.ts";
import type { CostKind } from "../model/sizing/feature-tree.ts";
import type { Factor, FactorUnit, Frame } from "../model/sizing/frame.ts";
import type { LeverUnit } from "./levers.ts";

// Value sizing, goals with evidence (PRD 05, section R; tech spec
// 261202-value-goals). What the PM decides, kept with history: the rollout,
// each confirmed driver's frame and transition, the feature's cost lines,
// and every factor's three values. The model (src/model/sizing) turns them
// into the case.

export type { CostKind, Factor, FactorUnit, Frame };

// Where a frame or a value came from. "default": the app's reach × effect,
// before anyone chose; "pm": typed on the screen; "analyst": a proposal the
// PM accepted.
export type SizingSource = "default" | "pm" | "analyst";

// The PM's rollout (R23): when the feature launches and how many months it
// takes to reach all the users it will reach.
export interface RolloutRecord {
  launchMonth: number;
  adoptionMonths: number;
  source: SizingSource;
  reason: string;
  changedOn: IsoDate;
  changedBy: string;
}

// A confirmed driver's goal: its frame, how long the new behaviour takes to
// settle, and the PM's reason when a scenario lands beyond the band (R18).
export interface DriverGoalRecord {
  lever: LeverId;
  frame: Frame;
  frameSource: SizingSource;
  settleMonths: number | null;
  bandReason: string | null;
  // The value the feature commits to bring the driver to, and by when:
  // suggested by the analyst, set by the PM (founder, 2026-12-02). null
  // until the PM sets it.
  target: DriverTarget | null;
  reason: string;
  changedOn: IsoDate;
  changedBy: string;
}

export interface DriverTarget {
  // The driver's value, e.g. 0.9853 for a monthly retention of 98.53%.
  value: Decimal;
  // The case's month by which it's reached.
  byMonth: number;
  setBy: string;
  setOn: IsoDate;
}

// One of the feature's costs (R20). `month` is the one-off cost's month,
// or a monthly cost's first month (null: from month 1); `endMonth` a
// monthly cost's last month (null: to the end of the case). A removed line
// stays in the history.
export interface CostLineRecord {
  id: string;
  name: string;
  kind: CostKind;
  frame: Frame;
  month: number | null;
  endMonth: number | null;
  removed: boolean;
  source: SizingSource;
  reason: string;
  changedOn: IsoDate;
  changedBy: string;
}

// What a factor's values hang on: a driver's goal or a cost line.
export type SizingTarget = { kind: "driver"; lever: LeverId } | { kind: "cost"; id: string };

// One revision of a factor's three values. Defended (R16) by the evidence
// cards it cites, by its reason, or both.
export interface FactorValuesRecord {
  target: SizingTarget;
  factorId: string;
  values: ScenarioValues;
  confidence: Confidence;
  source: "manual" | "AI suggestion";
  owner: string;
  reason: string;
  // Ids of accepted evidence cards (suggestions) this value rests on.
  cites: number[];
  changedOn: IsoDate;
  changedBy: string;
}

export function targetKey(target: SizingTarget): string {
  return target.kind === "driver" ? `driver:${target.lever}` : `cost:${target.id}`;
}

// A lever's unit as a frame's factor unit: the unit the goal must end in.
export function factorUnitOfLever(unit: LeverUnit): FactorUnit {
  switch (unit) {
    case "fraction":
    case "fraction-per-month":
      return "rate";
    case "brl":
      return "brl";
    case "customers":
      return "customers";
  }
}
