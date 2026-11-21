import type { Assumption, AssumptionKey } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import type { Decimal } from "../model/decimal.ts";
import type { RetentionCaseInputs } from "../model/retention-case.ts";
import type { ScenarioInputs, ScenarioName } from "../model/scenarios.ts";
import { RETENTION_ASSUMPTION_KEYS } from "./retention-template.ts";

// The ledger decides *what* goes into the model; the model only computes.
// Only accepted assumptions are here: pending suggestions live in the inbox
// and never reach this function (core principle 3).

export function buildScenarioInputs(initiative: Initiative, assumptions: Assumption[]): ScenarioInputs {
  return {
    pessimistic: buildCaseInputs(initiative, assumptions, "pessimistic"),
    base: buildCaseInputs(initiative, assumptions, "base"),
    optimistic: buildCaseInputs(initiative, assumptions, "optimistic"),
  };
}

export function buildCaseInputs(
  initiative: Initiative,
  assumptions: Assumption[],
  scenario: ScenarioName,
): RetentionCaseInputs {
  function valueOf(key: AssumptionKey): Decimal {
    const assumption: Assumption | undefined = assumptions.find((item: Assumption): boolean => item.key === key);
    if (assumption === undefined) {
      throw new Error(`Missing assumption: ${key}`);
    }
    return assumption.current.values[scenario];
  }
  return inputsFromValues(initiative, valueOf);
}

// The model's inputs from any way of reading one value per key. The server
// reads a scenario of the stored case (above); the web app reads the base
// values with the PM's dragged ones on top, to rerun the model in the
// browser as the PM explores (PRD 05, R5).
export function inputsFromValues(
  initiative: Pick<Initiative, "horizonMonths" | "launchMonth">,
  valueOf: (key: AssumptionKey) => Decimal,
): RetentionCaseInputs {
  return {
    horizonMonths: initiative.horizonMonths,
    launchMonth: initiative.launchMonth,
    activeCustomersAtStart: valueOf("activeCustomersAtStart"),
    baselineMonthlyRetention: valueOf("baselineMonthlyRetention"),
    baselineRetentionTrendPerMonth: valueOf("baselineRetentionTrendPerMonth"),
    chatbotUserShare: valueOf("chatbotUserShare"),
    chatbotPixAdoption: valueOf("chatbotPixAdoption"),
    retentionGainAmongFeatureUsers: valueOf("retentionGainAmongFeatureUsers"),
    averageBalancePerCustomer: valueOf("averageBalancePerCustomer"),
    monthlyYieldKeptOnBalances: valueOf("monthlyYieldKeptOnBalances"),
    monthlyCardSpendPerCustomer: valueOf("monthlyCardSpendPerCustomer"),
    interchangeRate: valueOf("interchangeRate"),
    pixConversationsPerFeatureUserPerMonth: valueOf("pixConversationsPerFeatureUserPerMonth"),
    aiCostPerConversation: valueOf("aiCostPerConversation"),
    pixValuePerFeatureUserPerMonth: valueOf("pixValuePerFeatureUserPerMonth"),
    fraudAndErrorLossRate: valueOf("fraudAndErrorLossRate"),
    squadMonthlyCost: valueOf("squadMonthlyCost"),
    payrollChargeRate: valueOf("payrollChargeRate"),
    revenueTaxRate: valueOf("revenueTaxRate"),
    oneOffSecurityCost: valueOf("oneOffSecurityCost"),
  };
}

// The keys a case still needs before the model can run. Screens show these
// as "to fill in" instead of a P&L.
export function findMissingAssumptions(assumptions: Assumption[]): AssumptionKey[] {
  const missing: AssumptionKey[] = [];
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    const found: boolean = assumptions.some((item: Assumption): boolean => item.key === key);
    if (!found) {
      missing.push(key);
    }
  }
  return missing;
}
