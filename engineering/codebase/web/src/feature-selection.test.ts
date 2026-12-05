import { describe, expect, it } from "vitest";
import type { FeatureSelection } from "../../src/service/company-financials-service.ts";
import { switchedOn, withFeature } from "./feature-selection.ts";

describe("withFeature", (): void => {
  it("switches one feature to a scenario, or off, leaving the others", (): void => {
    const start: FeatureSelection[] = [{ featureId: "a", scenario: "base" }];
    expect(withFeature(start, "b", "optimistic")).toEqual([
      { featureId: "a", scenario: "base" },
      { featureId: "b", scenario: "optimistic" },
    ]);
    expect(withFeature(start, "a", null)).toEqual([]);
  });
});

describe("switchedOn", (): void => {
  it("turns a feature on in base when opened from its page", (): void => {
    expect(switchedOn([], "pix")).toEqual([{ featureId: "pix", scenario: "base" }]);
  });

  it("keeps the scenario already chosen", (): void => {
    const chosen: FeatureSelection[] = [{ featureId: "pix", scenario: "pessimistic" }];
    expect(switchedOn(chosen, "pix")).toEqual(chosen);
  });
});
