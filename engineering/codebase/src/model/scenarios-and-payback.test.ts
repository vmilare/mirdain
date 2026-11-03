import { describe, expect, it } from "vitest";
import { decimalFromString } from "./decimal.ts";
import { tarumaBaseInputs } from "./fixtures/taruma.ts";
import { findPaybackMonth } from "./payback.ts";
import { runRetentionCase } from "./retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "./retention-case.ts";
import { runScenarios } from "./scenarios.ts";
import type { ScenarioInputs, ScenarioResults } from "./scenarios.ts";
import { itemAt } from "./test-helpers.ts";

function tarumaWithGain(gain: string): RetentionCaseInputs {
  const inputs: RetentionCaseInputs = tarumaBaseInputs();
  inputs.retentionGainAmongFeatureUsers = decimalFromString(gain);
  return inputs;
}

describe("findPaybackMonth", (): void => {
  it("finds the first month the cumulative impact is no longer negative", (): void => {
    // Checked against the independent Python calculation.
    expect(findPaybackMonth(runRetentionCase(tarumaBaseInputs()))).toBe(16);
  });

  it("returns null when the case never pays back", (): void => {
    expect(findPaybackMonth(runRetentionCase(tarumaWithGain("0")))).toBeNull();
  });

  it("counts a cumulative impact of exactly zero as paid back", (): void => {
    const inputs: RetentionCaseInputs = tarumaWithGain("0");
    inputs.squadMonthlyCost = decimalFromString("0");
    inputs.oneOffSecurityCost = decimalFromString("0");
    inputs.aiCostPerConversation = decimalFromString("0");
    inputs.fraudAndErrorLossRate = decimalFromString("0");

    expect(findPaybackMonth(runRetentionCase(inputs))).toBe(1);
  });
});

describe("runScenarios", (): void => {
  const inputs: ScenarioInputs = {
    pessimistic: tarumaWithGain("0.004"),
    base: tarumaWithGain("0.01"),
    optimistic: tarumaWithGain("0.015"),
  };
  const results: ScenarioResults = runScenarios(inputs);

  it("runs the model once per scenario, with that scenario's inputs", (): void => {
    expect(results.base).toEqual(runRetentionCase(inputs.base));
    expect(results.pessimistic).toEqual(runRetentionCase(inputs.pessimistic));
  });

  it("orders the outcomes when only the retention gain differs", (): void => {
    const lastMonthPessimistic: PnlMonth = itemAt(results.pessimistic, 35);
    const lastMonthBase: PnlMonth = itemAt(results.base, 35);
    const lastMonthOptimistic: PnlMonth = itemAt(results.optimistic, 35);

    expect(lastMonthPessimistic.cumulativeNetImpact.lessThan(lastMonthBase.cumulativeNetImpact)).toBe(true);
    expect(lastMonthBase.cumulativeNetImpact.lessThan(lastMonthOptimistic.cumulativeNetImpact)).toBe(true);
  });
});
