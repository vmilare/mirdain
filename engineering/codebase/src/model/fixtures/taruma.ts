import { decimalFromString } from "../decimal.ts";
import type { RetentionCaseInputs } from "../retention-case.ts";

// Base-scenario inputs for Tarumã's "Pix through the chatbot" case
// (definitions/03-ideation/demo-scenario.md). Every figure is fictional (core principle 6).
// First draft for the model's tests; block B7 refines them together with the
// fictional research and turns them into assumptions with evidence.
export function tarumaBaseInputs(): RetentionCaseInputs {
  return {
    horizonMonths: 36,
    launchMonth: 4,

    activeCustomersAtStart: decimalFromString("4000000"),
    // 1.5% of customers leave each month.
    baselineMonthlyRetention: decimalFromString("0.985"),
    // Competitors' assistants erode it by 0.03 points a month if we do nothing.
    baselineRetentionTrendPerMonth: decimalFromString("-0.0003"),
    chatbotUserShare: decimalFromString("0.35"),
    chatbotPixAdoption: decimalFromString("0.3"),
    // The assumption the CFO will attack: one point of monthly retention.
    retentionGainAmongFeatureUsers: decimalFromString("0.01"),

    averageBalancePerCustomer: decimalFromString("2000"),
    monthlyYieldKeptOnBalances: decimalFromString("0.007"),
    monthlyCardSpendPerCustomer: decimalFromString("1200"),
    interchangeRate: decimalFromString("0.007"),

    pixConversationsPerFeatureUserPerMonth: decimalFromString("3"),
    aiCostPerConversation: decimalFromString("0.12"),
    pixValuePerFeatureUserPerMonth: decimalFromString("400"),
    fraudAndErrorLossRate: decimalFromString("0.0005"),

    squadMonthlyCost: decimalFromString("120000"),
    payrollChargeRate: decimalFromString("0.8"),
    revenueTaxRate: decimalFromString("0.1125"),
    oneOffSecurityCost: decimalFromString("300000"),
  };
}
