// A goal's frame (PRD 05, section R): the factors whose product is the
// change a feature brings to one value driver, or one of its costs. By
// default a driver's frame is "who it reaches × how much it moves them";
// the analyst can propose another (2 to 6 factors), which the PM accepts.
// The model checks the units, so a frame can only ever produce a number in
// the driver's own unit (or BRL, for a cost).

// What a factor counts. `share` and `count` carry no unit of their own (a
// share of customers, conversations a month per customer); exactly one
// factor carries the result's unit.
export type FactorUnit = "share" | "count" | "brl" | "rate" | "customers";

export const FACTOR_UNITS: FactorUnit[] = ["share", "count", "brl", "rate", "customers"];

export interface Factor {
  // Part of a node id, so letters and digits only, starting with a letter.
  id: string;
  name: string;
  unit: FactorUnit;
  // Why it's there: the PM and the CFO read the frame as one line.
  why: string;
}

export interface Frame {
  factors: Factor[];
}

// What a frame must produce: a change in a driver (in the driver's unit),
// or a cost in BRL.
export type FrameTarget = { kind: "driver"; unit: FactorUnit } | { kind: "cost" };

// A driver's frame splits the change at least in two (who, how much); a
// cost can be one amount (the squad a month).
export const MIN_DRIVER_FACTORS: number = 2;
export const MIN_COST_FACTORS: number = 1;
export const MAX_FACTORS: number = 6;

const ID_PATTERN: RegExp = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/;

// "Who it reaches × how much it moves them" (PRD 05, R14). The names are
// for the screen to translate; the ids are what the values hang on.
export function defaultDriverFrame(unit: FactorUnit): Frame {
  return {
    factors: [
      { id: "reach", name: "reach", unit: "share", why: "default" },
      { id: "effect", name: "effect", unit: unit, why: "default" },
    ],
  };
}

// Everything wrong with a frame, in words; empty when it's valid. A list,
// not a throw, so the PM (or the analyst) sees every problem at once.
export function frameProblems(frame: Frame, target: FrameTarget): string[] {
  const problems: string[] = [];
  const count: number = frame.factors.length;
  const least: number = target.kind === "driver" ? MIN_DRIVER_FACTORS : MIN_COST_FACTORS;
  if (count < least || count > MAX_FACTORS) {
    problems.push(`This frame needs ${least} to ${MAX_FACTORS} factors; it has ${count}`);
  }
  const seen: Set<string> = new Set<string>();
  for (const factor of frame.factors) {
    if (!ID_PATTERN.test(factor.id)) {
      problems.push(`Factor id "${factor.id}" must be letters and digits, starting with a letter`);
    }
    if (seen.has(factor.id)) {
      problems.push(`Factor id "${factor.id}" appears twice`);
    }
    seen.add(factor.id);
    if (factor.name.trim() === "") {
      problems.push(`Factor "${factor.id}" needs a name`);
    }
  }
  const resultUnit: FactorUnit = target.kind === "cost" ? "brl" : target.unit;
  const carrying: Factor[] = factorsCarryingUnit(frame);
  if (carrying.length !== 1) {
    problems.push(`Exactly one factor must be in ${resultUnit}; the others are shares or counts (found ${carrying.length} with a unit)`);
    return problems;
  }
  const carrier: Factor | undefined = carrying[0];
  if (carrier !== undefined && carrier.unit !== resultUnit) {
    problems.push(`The frame must end in ${resultUnit}, but "${carrier.id}" is in ${carrier.unit}`);
  }
  return problems;
}

// The factors that aren't a plain share or count.
function factorsCarryingUnit(frame: Frame): Factor[] {
  const carrying: Factor[] = [];
  for (const factor of frame.factors) {
    if (factor.unit !== "share" && factor.unit !== "count") {
      carrying.push(factor);
    }
  }
  return carrying;
}
