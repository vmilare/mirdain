import { requireFraction, requireNonNegative } from "./checks.ts";
import { ONE, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { projectCustomers } from "./retention-bridge.ts";
import type { CustomerMonth, RetentionBridgeInputs } from "./retention-bridge.ts";

// The retention template (F19): the P&L shape for a defensive initiative,
// one that earns no direct revenue and pays off by keeping customers.
// Every line is *incremental*: the difference between doing the initiative
// and doing nothing (F13). The guided lines (F1) include the ones a CFO
// asks about first: revenue taxes and payroll charges.
//
// All money is in BRL per month. Rates are fractions per month.

export interface RetentionCaseInputs {
  horizonMonths: number;
  launchMonth: number;

  // Customers and retention.
  activeCustomersAtStart: Decimal;
  baselineMonthlyRetention: Decimal;
  baselineRetentionTrendPerMonth: Decimal;
  // Feature users = active customers × chatbot user share × chatbot Pix adoption.
  chatbotUserShare: Decimal;
  chatbotPixAdoption: Decimal;
  retentionGainAmongFeatureUsers: Decimal;

  // What a retained customer is worth each month.
  averageBalancePerCustomer: Decimal;
  // Share of the balance the company keeps as income each month.
  monthlyYieldKeptOnBalances: Decimal;
  monthlyCardSpendPerCustomer: Decimal;
  interchangeRate: Decimal;

  // What each feature user costs each month.
  pixConversationsPerFeatureUserPerMonth: Decimal;
  aiCostPerConversation: Decimal;
  pixValuePerFeatureUserPerMonth: Decimal;
  // Share of the Pix value lost to fraud and errors (a Pix can't be reversed).
  fraudAndErrorLossRate: Decimal;

  // What the initiative itself costs.
  squadMonthlyCost: Decimal;
  // Payroll charges on top of the squad's cost, e.g. 0.8 for +80%.
  payrollChargeRate: Decimal;
  // Taxes on gross revenue (PIS/COFINS, ISS), as one combined rate.
  revenueTaxRate: Decimal;
  // Paid in month 1, before launch: security and compliance work.
  oneOffSecurityCost: Decimal;
}

export interface PnlMonth {
  month: number;
  customersWithout: Decimal;
  customersWith: Decimal;
  featureUsers: Decimal;
  incrementalCustomers: Decimal;

  floatIncome: Decimal;
  interchangeIncome: Decimal;
  grossRevenue: Decimal;
  revenueTaxes: Decimal;
  netRevenue: Decimal;

  squadCost: Decimal;
  aiCost: Decimal;
  fraudAndErrorLosses: Decimal;
  securityCost: Decimal;
  totalCosts: Decimal;

  netImpact: Decimal;
  cumulativeNetImpact: Decimal;
}

// Any line of the P&L: every key of PnlMonth except "month".
export type PnlLine = Exclude<keyof PnlMonth, "month">;

// Every line in the order a P&L is read: customers, revenue, costs, result.
// A test checks that no line of PnlMonth is missing here.
export const PNL_LINES: PnlLine[] = [
  "customersWithout",
  "customersWith",
  "featureUsers",
  "incrementalCustomers",
  "floatIncome",
  "interchangeIncome",
  "grossRevenue",
  "revenueTaxes",
  "netRevenue",
  "squadCost",
  "aiCost",
  "fraudAndErrorLosses",
  "securityCost",
  "totalCosts",
  "netImpact",
  "cumulativeNetImpact",
];

export function runRetentionCase(inputs: RetentionCaseInputs): PnlMonth[] {
  checkRetentionCaseInputs(inputs);

  const customerMonths: CustomerMonth[] = projectCustomers(toBridgeInputs(inputs));
  const squadCost: Decimal = inputs.squadMonthlyCost.times(ONE.plus(inputs.payrollChargeRate));

  const rows: PnlMonth[] = [];
  let cumulativeNetImpact: Decimal = ZERO;

  for (const customers of customerMonths) {
    // Revenue counts the customers still active at the end of the month.
    const floatIncome: Decimal = customers.incrementalCustomers
      .times(inputs.averageBalancePerCustomer)
      .times(inputs.monthlyYieldKeptOnBalances);
    const interchangeIncome: Decimal = customers.incrementalCustomers
      .times(inputs.monthlyCardSpendPerCustomer)
      .times(inputs.interchangeRate);
    const grossRevenue: Decimal = floatIncome.plus(interchangeIncome);
    const revenueTaxes: Decimal = grossRevenue.times(inputs.revenueTaxRate);
    const netRevenue: Decimal = grossRevenue.minus(revenueTaxes);

    const aiCost: Decimal = customers.featureUsers
      .times(inputs.pixConversationsPerFeatureUserPerMonth)
      .times(inputs.aiCostPerConversation);
    const fraudAndErrorLosses: Decimal = customers.featureUsers
      .times(inputs.pixValuePerFeatureUserPerMonth)
      .times(inputs.fraudAndErrorLossRate);
    const securityCost: Decimal = customers.month === 1 ? inputs.oneOffSecurityCost : ZERO;
    const totalCosts: Decimal = squadCost.plus(aiCost).plus(fraudAndErrorLosses).plus(securityCost);

    const netImpact: Decimal = netRevenue.minus(totalCosts);
    cumulativeNetImpact = cumulativeNetImpact.plus(netImpact);

    rows.push({
      month: customers.month,
      customersWithout: customers.customersWithout,
      customersWith: customers.customersWith,
      featureUsers: customers.featureUsers,
      incrementalCustomers: customers.incrementalCustomers,
      floatIncome: floatIncome,
      interchangeIncome: interchangeIncome,
      grossRevenue: grossRevenue,
      revenueTaxes: revenueTaxes,
      netRevenue: netRevenue,
      squadCost: squadCost,
      aiCost: aiCost,
      fraudAndErrorLosses: fraudAndErrorLosses,
      securityCost: securityCost,
      totalCosts: totalCosts,
      netImpact: netImpact,
      cumulativeNetImpact: cumulativeNetImpact,
    });
  }
  return rows;
}

// Unit economics, used by the break-even search (B2) and shown to the CFO.
// Gross revenue one retained customer brings in each month.
export function monthlyRevenuePerCustomer(inputs: RetentionCaseInputs): Decimal {
  const float: Decimal = inputs.averageBalancePerCustomer.times(inputs.monthlyYieldKeptOnBalances);
  const interchange: Decimal = inputs.monthlyCardSpendPerCustomer.times(inputs.interchangeRate);
  return float.plus(interchange);
}

// Variable cost of one feature user each month: AI conversations plus losses.
export function monthlyCostPerFeatureUser(inputs: RetentionCaseInputs): Decimal {
  const ai: Decimal = inputs.pixConversationsPerFeatureUserPerMonth.times(inputs.aiCostPerConversation);
  const losses: Decimal = inputs.pixValuePerFeatureUserPerMonth.times(inputs.fraudAndErrorLossRate);
  return ai.plus(losses);
}

function toBridgeInputs(inputs: RetentionCaseInputs): RetentionBridgeInputs {
  return {
    horizonMonths: inputs.horizonMonths,
    launchMonth: inputs.launchMonth,
    activeCustomersAtStart: inputs.activeCustomersAtStart,
    baselineMonthlyRetention: inputs.baselineMonthlyRetention,
    baselineRetentionTrendPerMonth: inputs.baselineRetentionTrendPerMonth,
    featureUserShare: inputs.chatbotUserShare.times(inputs.chatbotPixAdoption),
    retentionGainAmongFeatureUsers: inputs.retentionGainAmongFeatureUsers,
  };
}

// The bridge checks its own inputs; these are the rest.
function checkRetentionCaseInputs(inputs: RetentionCaseInputs): void {
  requireFraction("Chatbot user share", inputs.chatbotUserShare);
  requireFraction("Chatbot Pix adoption", inputs.chatbotPixAdoption);
  requireNonNegative("Average balance per customer", inputs.averageBalancePerCustomer);
  requireFraction("Monthly yield kept on balances", inputs.monthlyYieldKeptOnBalances);
  requireNonNegative("Monthly card spend per customer", inputs.monthlyCardSpendPerCustomer);
  requireFraction("Interchange rate", inputs.interchangeRate);
  requireNonNegative("Pix conversations per feature user", inputs.pixConversationsPerFeatureUserPerMonth);
  requireNonNegative("AI cost per conversation", inputs.aiCostPerConversation);
  requireNonNegative("Pix value per feature user", inputs.pixValuePerFeatureUserPerMonth);
  requireFraction("Fraud and error loss rate", inputs.fraudAndErrorLossRate);
  requireNonNegative("Squad monthly cost", inputs.squadMonthlyCost);
  // Not a fraction: Brazilian payroll charges can exceed 100% of salary.
  requireNonNegative("Payroll charge rate", inputs.payrollChargeRate);
  requireFraction("Revenue tax rate", inputs.revenueTaxRate);
  requireNonNegative("One-off security cost", inputs.oneOffSecurityCost);
}
