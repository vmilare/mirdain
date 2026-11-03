import { runRetentionCase } from "./retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "./retention-case.ts";
import type { ScenarioName } from "./scenarios.ts";

// F4: the approved projection (the "orçado"), frozen so it can't be quietly
// edited later. Actuals are compared with this, never with the live case
// (core principle 4).
//
// It keeps the outputs as well as the inputs. Re-running the inputs would
// give the same numbers today, but the model's code may change over time;
// the frozen rows are what the CFO actually approved.

export interface FrozenProjection {
  readonly label: string;
  // Passed in by the caller: the model never reads today's date.
  readonly frozenOn: string;
  readonly scenario: ScenarioName;
  readonly inputs: Readonly<RetentionCaseInputs>;
  readonly rows: readonly Readonly<PnlMonth>[];
}

export function freezeProjection(
  label: string,
  frozenOn: string,
  scenario: ScenarioName,
  inputs: RetentionCaseInputs,
): FrozenProjection {
  const rows: PnlMonth[] = runRetentionCase(inputs);
  for (const row of rows) {
    Object.freeze(row);
  }
  return Object.freeze({
    label: label,
    frozenOn: frozenOn,
    scenario: scenario,
    // A copy, so later edits to the caller's object can't reach the frozen one.
    inputs: Object.freeze({ ...inputs }),
    rows: Object.freeze(rows),
  });
}
