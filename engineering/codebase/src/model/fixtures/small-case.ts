import { decimalFromString } from "../decimal.ts";
import type { RetentionCaseInputs } from "../retention-case.ts";

// A tiny case with round numbers, so every expected value in the tests can
// be checked by hand:
// - 1000 customers, 90% monthly retention, flat; half of them become feature
//   users and gain 5 points of retention from month 2;
// - a retained customer brings 1000 × 0.01 + 500 × 0.01 = 15 a month;
// - a feature user costs 2 × 0.5 + 100 × 0.001 = 1.1 a month;
// - the squad costs 10000 × 1.8 = 18000 a month, plus 5000 once in month 1.
export function smallCaseInputs(): RetentionCaseInputs {
  return {
    horizonMonths: 3,
    launchMonth: 2,
    activeCustomersAtStart: decimalFromString("1000"),
    baselineMonthlyRetention: decimalFromString("0.9"),
    baselineRetentionTrendPerMonth: decimalFromString("0"),
    chatbotUserShare: decimalFromString("1"),
    chatbotPixAdoption: decimalFromString("0.5"),
    retentionGainAmongFeatureUsers: decimalFromString("0.05"),
    averageBalancePerCustomer: decimalFromString("1000"),
    monthlyYieldKeptOnBalances: decimalFromString("0.01"),
    monthlyCardSpendPerCustomer: decimalFromString("500"),
    interchangeRate: decimalFromString("0.01"),
    pixConversationsPerFeatureUserPerMonth: decimalFromString("2"),
    aiCostPerConversation: decimalFromString("0.5"),
    pixValuePerFeatureUserPerMonth: decimalFromString("100"),
    fraudAndErrorLossRate: decimalFromString("0.001"),
    squadMonthlyCost: decimalFromString("10000"),
    payrollChargeRate: decimalFromString("0.8"),
    revenueTaxRate: decimalFromString("0.1"),
    oneOffSecurityCost: decimalFromString("5000"),
  };
}
