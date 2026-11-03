import { describe, expect, it } from "vitest";
import { findBreakEvenRetentionGain } from "./break-even.ts";
import type { BreakEvenResult } from "./break-even.ts";
import { decimalFromString } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { tarumaBaseInputs } from "./fixtures/taruma.ts";
import { findPaybackMonth } from "./payback.ts";
import { runRetentionCase } from "./retention-case.ts";
import type { RetentionCaseInputs } from "./retention-case.ts";
import { expectDecimal } from "./test-helpers.ts";

// Fails the test unless a gain was found, and returns it with its type
// narrowed to Decimal.
function foundGain(result: BreakEvenResult): Decimal {
  if (result.kind !== "found") {
    throw new Error(`Expected a break-even gain, got "${result.kind}"`);
  }
  return result.retentionGain;
}

function paybackWithGain(inputs: RetentionCaseInputs, gain: Decimal): number | null {
  return findPaybackMonth(runRetentionCase({ ...inputs, retentionGainAmongFeatureUsers: gain }));
}

describe("findBreakEvenRetentionGain", (): void => {
  it("matches the independent calculation for Tarumã", (): void => {
    // Computed with Python's decimal, same 50 bisection steps.
    const in24Months: Decimal = foundGain(findBreakEvenRetentionGain(tarumaBaseInputs(), 24));
    const in18Months: Decimal = foundGain(findBreakEvenRetentionGain(tarumaBaseInputs(), 18));

    expectDecimal(in24Months, "0.00638407293599804921413465308");
    expectDecimal(in18Months, "0.00866216086687661226406476089");
  });

  it("returns a gain that pays back in time, when a slightly smaller one doesn't", (): void => {
    const inputs: RetentionCaseInputs = tarumaBaseInputs();
    const gain: Decimal = foundGain(findBreakEvenRetentionGain(inputs, 24));
    const slightlySmaller: Decimal = gain.minus(decimalFromString("0.000001"));

    expect(paybackWithGain(inputs, gain)).toBeLessThanOrEqual(24);
    expect(paybackWithGain(inputs, slightlySmaller)).toBeGreaterThan(24);
  });

  it("asks for a bigger gain when the target is sooner", (): void => {
    const sooner: Decimal = foundGain(findBreakEvenRetentionGain(tarumaBaseInputs(), 12));
    const later: Decimal = foundGain(findBreakEvenRetentionGain(tarumaBaseInputs(), 36));

    expect(sooner.greaterThan(later)).toBe(true);
  });

  it("says when no gain can pay back before the feature is even live", (): void => {
    // Tarumã launches in month 4; by month 3 there's only cost.
    const result: BreakEvenResult = findBreakEvenRetentionGain(tarumaBaseInputs(), 3);

    expect(result.kind).toBe("out-of-reach");
  });

  it("says when each retained feature user loses money", (): void => {
    const inputs: RetentionCaseInputs = tarumaBaseInputs();
    inputs.aiCostPerConversation = decimalFromString("100");

    expect(findBreakEvenRetentionGain(inputs, 24).kind).toBe("unprofitable-users");
  });

  it("returns zero when the case pays back without any gain", (): void => {
    const inputs: RetentionCaseInputs = tarumaBaseInputs();
    inputs.squadMonthlyCost = decimalFromString("0");
    inputs.oneOffSecurityCost = decimalFromString("0");
    inputs.aiCostPerConversation = decimalFromString("0");
    inputs.fraudAndErrorLossRate = decimalFromString("0");

    expectDecimal(foundGain(findBreakEvenRetentionGain(inputs, 12)), "0");
  });

  it("refuses a target month outside the horizon", (): void => {
    expect((): BreakEvenResult => findBreakEvenRetentionGain(tarumaBaseInputs(), 37)).toThrow("Target payback month");
  });
});
