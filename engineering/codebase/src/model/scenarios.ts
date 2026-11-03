import { runRetentionCase } from "./retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "./retention-case.ts";

// F3: the same case under pessimistic, base and optimistic inputs.
// The model runs once per scenario; nothing is blended or averaged, so each
// result can be traced back to its own set of inputs.

export type ScenarioName = "pessimistic" | "base" | "optimistic";

// The order screens and exports show them in.
export const SCENARIO_NAMES: ScenarioName[] = ["pessimistic", "base", "optimistic"];

export type ScenarioInputs = Record<ScenarioName, RetentionCaseInputs>;
export type ScenarioResults = Record<ScenarioName, PnlMonth[]>;

export function runScenarios(inputs: ScenarioInputs): ScenarioResults {
  return {
    pessimistic: runRetentionCase(inputs.pessimistic),
    base: runRetentionCase(inputs.base),
    optimistic: runRetentionCase(inputs.optimistic),
  };
}
