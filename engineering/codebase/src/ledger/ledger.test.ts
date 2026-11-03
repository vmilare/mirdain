import { describe, expect, it } from "vitest";
import type { Assumption, Evidence } from "../domain/assumption.ts";
import { decimalFromString } from "../model/decimal.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import type { RetentionCaseInputs } from "../model/retention-case.ts";
import { buildCaseInputs, findMissingAssumptions } from "./case-inputs.ts";
import { findAssumptionFlags, suggestConfidence } from "./confidence.ts";
import type { AssumptionFlag } from "./confidence.ts";
import { testAssumption, testAssumptionsFrom, testEvidence, testInitiative } from "./fixtures.ts";
import { isAssumptionKey } from "./retention-template.ts";

function flagKinds(assumption: Assumption): string[] {
  return findAssumptionFlags(assumption).map((flag: AssumptionFlag): string => flag.kind);
}

describe("suggestConfidence", (): void => {
  it("suggests low with no evidence", (): void => {
    expect(suggestConfidence([], false)).toBe("low");
  });

  it("follows the strongest piece of evidence", (): void => {
    const evidence: Evidence[] = [testEvidence("guess"), testEvidence("market-research")];

    expect(suggestConfidence(evidence, false)).toBe("medium");
  });

  it("caps historical data at medium for an effect, since it's observational", (): void => {
    expect(suggestConfidence([testEvidence("historical-data")], false)).toBe("high");
    expect(suggestConfidence([testEvidence("historical-data")], true)).toBe("medium");
  });
});

describe("findAssumptionFlags", (): void => {
  it("flags an assumption with no evidence", (): void => {
    const assumption: Assumption = testAssumption("squadMonthlyCost", decimalFromString("120000"), []);

    expect(flagKinds(assumption)).toContain("no-evidence");
  });

  it("flags confidence set above what the evidence supports", (): void => {
    const assumption: Assumption = testAssumption("fraudAndErrorLossRate", decimalFromString("0.0005"), [
      testEvidence("guess"),
    ]);
    assumption.current.confidence = "high";

    expect(findAssumptionFlags(assumption)).toContainEqual({
      kind: "confidence-above-evidence",
      set: "high",
      suggested: "low",
    });
  });

  it("flags the demo's trap: an effect backed by internal data and a survey only", (): void => {
    const assumption: Assumption = testAssumption("retentionGainAmongFeatureUsers", decimalFromString("0.01"), [
      testEvidence("historical-data"),
      testEvidence("market-research"),
    ]);

    expect(flagKinds(assumption)).toEqual(["effect-without-controlled-test"]);
  });

  it("clears the effect flag once a pilot with a control group is in", (): void => {
    const assumption: Assumption = testAssumption("retentionGainAmongFeatureUsers", decimalFromString("0.01"), [
      testEvidence("customer-behavior"),
    ]);

    expect(flagKinds(assumption)).toEqual([]);
  });
});

describe("buildCaseInputs", (): void => {
  it("rebuilds the model inputs from accepted assumptions", (): void => {
    const original: RetentionCaseInputs = tarumaBaseInputs();
    const rebuilt: RetentionCaseInputs = buildCaseInputs(testInitiative(), testAssumptionsFrom(original), "base");

    expect(rebuilt).toEqual(original);
  });

  it("refuses to run with an assumption missing", (): void => {
    const assumptions: Assumption[] = testAssumptionsFrom(tarumaBaseInputs()).slice(1);

    expect((): RetentionCaseInputs => buildCaseInputs(testInitiative(), assumptions, "base")).toThrow(
      "Missing assumption: activeCustomersAtStart",
    );
    expect(findMissingAssumptions(assumptions)).toEqual(["activeCustomersAtStart"]);
  });
});

describe("isAssumptionKey", (): void => {
  it("accepts the template's keys only", (): void => {
    expect(isAssumptionKey("interchangeRate")).toBe(true);
    expect(isAssumptionKey("horizonMonths")).toBe(false);
    expect(isAssumptionKey("toString")).toBe(false);
  });
});
