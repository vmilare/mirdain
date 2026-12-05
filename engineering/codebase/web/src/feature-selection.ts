import type { ScenarioName } from "../../src/model/scenarios.ts";
import type { FeatureSelection } from "../../src/service/company-financials-service.ts";

// Which features the pro forma and the valuation add, and in which
// scenario (PRD 02, R12). A view setting, not a decision: it's kept in this
// browser only, so Company › Pro forma and Company › Valuation show the same
// choice, and nothing is saved on the server.

const SELECTION_KEY: string = "proFormaFeatures";
const SCENARIOS: ScenarioName[] = ["pessimistic", "base", "optimistic"];

export function loadSelections(): FeatureSelection[] {
  try {
    const text: string | null = localStorage.getItem(SELECTION_KEY);
    return text === null ? [] : parseStored(JSON.parse(text));
  } catch (error: unknown) {
    // Unavailable storage or a damaged value: start with no feature.
    return [];
  }
}

export function saveSelections(selections: FeatureSelection[]): void {
  try {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(selections));
  } catch (error: unknown) {
    // Private browsing can refuse storage; the choice then lasts the visit.
  }
}

// The stored value is checked like any outside data.
function parseStored(value: unknown): FeatureSelection[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const selections: FeatureSelection[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const featureId: unknown = "featureId" in item ? item.featureId : undefined;
    const scenario: unknown = "scenario" in item ? item.scenario : undefined;
    const known: ScenarioName | undefined = SCENARIOS.find((name: ScenarioName): boolean => name === scenario);
    if (typeof featureId === "string" && known !== undefined) {
      selections.push({ featureId: featureId, scenario: known });
    }
  }
  return selections;
}

// The selections with one feature switched to a scenario, or off (null).
export function withFeature(selections: FeatureSelection[], featureId: string, scenario: ScenarioName | null): FeatureSelection[] {
  const next: FeatureSelection[] = selections.filter((item: FeatureSelection): boolean => item.featureId !== featureId);
  if (scenario !== null) {
    next.push({ featureId: featureId, scenario: scenario });
  }
  return next;
}

// Opening the company's projections from a feature switches that feature
// on: in the scenario already chosen if it was on, else in base.
export function switchedOn(selections: FeatureSelection[], featureId: string): FeatureSelection[] {
  const current: FeatureSelection | undefined = selections.find((item: FeatureSelection): boolean => item.featureId === featureId);
  if (current !== undefined) {
    return selections;
  }
  return withFeature(selections, featureId, "base");
}
