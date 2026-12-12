import { requireFraction, requireNonNegative, requireWholeNumberBetween } from "./checks.ts";
import type { Decimal } from "./decimal.ts";
import { MAX_HORIZON_MONTHS } from "./engine/evaluate.ts";
import { runStandardRetentionTree } from "./engine/retention-adapter.ts";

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

// Since 2026-11-12 the P&L is computed by the engine, running the standard
// retention tree (engine/standard-retention-tree.ts). This function keeps its
// name and shape so the service, API, MCP server, Excel export and web app
// didn't have to change: an adapter (2026-11-12 learning log).
export function runRetentionCase(inputs: RetentionCaseInputs): PnlMonth[] {
  checkRetentionCaseInputs(inputs);
  return runStandardRetentionTree(inputs);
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

// Checked before the engine runs, so errors name the assumption as the
// person knows it ("Chatbot Pix adoption"), not the node id. The engine
// still checks every node's bound month by month (a trend can push a valid
// rate out of range later).
function checkRetentionCaseInputs(inputs: RetentionCaseInputs): void {
  requireWholeNumberBetween("Horizon in months", inputs.horizonMonths, 1, MAX_HORIZON_MONTHS);
  requireWholeNumberBetween("Launch month", inputs.launchMonth, 1, inputs.horizonMonths);
  requireNonNegative("Active customers at start", inputs.activeCustomersAtStart);
  requireFraction("Baseline monthly retention", inputs.baselineMonthlyRetention);
  requireFraction("Chatbot user share", inputs.chatbotUserShare);
  requireFraction("Chatbot Pix adoption", inputs.chatbotPixAdoption);
  requireFraction("Feature user share", inputs.chatbotUserShare.times(inputs.chatbotPixAdoption));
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
