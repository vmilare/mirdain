import { decimalFromInteger } from "../decimal.ts";
import { everyMonth } from "./evaluate.ts";
import type { InputValues } from "./evaluate.ts";
import type { DriverTree, NodeBound, NodeId, NodeUnit, Operation, TreeNode } from "./tree.ts";
import type { RetentionCaseInputs } from "../retention-case.ts";

// The standard case: the retention template (F19) written as a driver tree.
// It's the same P&L the original runRetentionCase computed with formulas in
// code, line for line and in the same order of arithmetic, so it gives the
// same digits (equivalence test in standard-retention-tree.test.ts). Every
// line is incremental: doing the initiative minus doing nothing (F13).
//
// Two worlds start from the same customers. "Without": everyone keeps the
// baseline retention. "With": feature users, once the feature is live,
// retain at the baseline plus a gain. The difference is the customers kept.

function input(id: NodeId, unit: NodeUnit, bound: NodeBound): TreeNode {
  return { id: id, unit: unit, bound: bound, operation: { kind: "input" } };
}

function formula(id: NodeId, unit: NodeUnit, operation: Operation, bound: NodeBound = "none"): TreeNode {
  return { id: id, unit: unit, bound: bound, operation: operation };
}

export const STANDARD_RETENTION_TREE: DriverTree = {
  name: "standard-retention",
  nodes: [
    // ---------- Inputs: one per assumption in the ledger ----------
    input("launchMonth", "month", "none"),
    input("activeCustomersAtStart", "customers", "non-negative"),
    input("baselineMonthlyRetention", "rate", "fraction"),
    input("baselineRetentionTrendPerMonth", "rate", "none"),
    input("chatbotUserShare", "rate", "fraction"),
    input("chatbotPixAdoption", "rate", "fraction"),
    input("retentionGainAmongFeatureUsers", "rate", "none"),
    input("averageBalancePerCustomer", "brl", "non-negative"),
    input("monthlyYieldKeptOnBalances", "rate", "fraction"),
    input("monthlyCardSpendPerCustomer", "brl", "non-negative"),
    input("interchangeRate", "rate", "fraction"),
    input("pixConversationsPerFeatureUserPerMonth", "count", "non-negative"),
    input("aiCostPerConversation", "brl", "non-negative"),
    input("pixValuePerFeatureUserPerMonth", "brl", "non-negative"),
    input("fraudAndErrorLossRate", "rate", "fraction"),
    input("squadMonthlyCost", "brl", "non-negative"),
    // Not a fraction: Brazilian payroll charges can exceed 100% of salary.
    input("payrollChargeRate", "rate", "non-negative"),
    input("revenueTaxRate", "rate", "fraction"),
    input("oneOffSecurityCost", "brl", "non-negative"),

    formula("one", "count", { kind: "constant", value: "1" }),
    formula("zero", "count", { kind: "constant", value: "0" }),
    formula("firstMonth", "month", { kind: "constant", value: "1" }),

    // ---------- Customers: the two worlds ----------
    formula("featureUserShare", "rate", { kind: "product", factors: ["chatbotUserShare", "chatbotPixAdoption"] }, "fraction"),
    formula("baselineRetention", "rate", { kind: "trend", start: "baselineMonthlyRetention", slopePerMonth: "baselineRetentionTrendPerMonth" }, "fraction"),
    formula("retentionWithGain", "rate", { kind: "sum", terms: ["baselineRetention", "retentionGainAmongFeatureUsers"] }),
    formula("featureGroupRetention", "rate", { kind: "switch-at", month: "launchMonth", before: "baselineRetention", after: "retentionWithGain" }, "fraction"),
    formula("featureGroupAtStart", "customers", { kind: "product", factors: ["activeCustomersAtStart", "featureUserShare"] }),
    formula("otherCustomersAtStart", "customers", { kind: "difference", from: "activeCustomersAtStart", subtract: "featureGroupAtStart" }),
    formula("customersWithout", "customers", { kind: "compound", startValue: "activeCustomersAtStart", rate: "baselineRetention" }),
    formula("featureGroup", "customers", { kind: "compound", startValue: "featureGroupAtStart", rate: "featureGroupRetention" }),
    formula("otherCustomers", "customers", { kind: "compound", startValue: "otherCustomersAtStart", rate: "baselineRetention" }),
    formula("customersWith", "customers", { kind: "sum", terms: ["featureGroup", "otherCustomers"] }),
    // Zero before launch: the feature doesn't exist yet.
    formula("featureUsers", "customers", { kind: "switch-at", month: "launchMonth", before: "zero", after: "featureGroup" }),
    formula("incrementalCustomers", "customers", { kind: "difference", from: "customersWith", subtract: "customersWithout" }),

    // ---------- Revenue from the customers kept ----------
    formula("floatIncome", "brl", { kind: "product", factors: ["incrementalCustomers", "averageBalancePerCustomer", "monthlyYieldKeptOnBalances"] }),
    formula("interchangeIncome", "brl", { kind: "product", factors: ["incrementalCustomers", "monthlyCardSpendPerCustomer", "interchangeRate"] }),
    formula("grossRevenue", "brl", { kind: "sum", terms: ["floatIncome", "interchangeIncome"] }),
    formula("revenueTaxes", "brl", { kind: "product", factors: ["grossRevenue", "revenueTaxRate"] }),
    formula("netRevenue", "brl", { kind: "difference", from: "grossRevenue", subtract: "revenueTaxes" }),

    // ---------- Costs ----------
    formula("onePlusPayrollCharges", "rate", { kind: "sum", terms: ["one", "payrollChargeRate"] }),
    formula("squadCost", "brl", { kind: "product", factors: ["squadMonthlyCost", "onePlusPayrollCharges"] }),
    formula("aiCost", "brl", { kind: "product", factors: ["featureUsers", "pixConversationsPerFeatureUserPerMonth", "aiCostPerConversation"] }),
    formula("fraudAndErrorLosses", "brl", { kind: "product", factors: ["featureUsers", "pixValuePerFeatureUserPerMonth", "fraudAndErrorLossRate"] }),
    // Paid in month 1, before launch: security and compliance work.
    formula("securityCost", "brl", { kind: "in-month", month: "firstMonth", value: "oneOffSecurityCost" }),
    formula("totalCosts", "brl", { kind: "sum", terms: ["squadCost", "aiCost", "fraudAndErrorLosses", "securityCost"] }),

    // ---------- Result ----------
    formula("netImpact", "brl", { kind: "difference", from: "netRevenue", subtract: "totalCosts" }),
    formula("cumulativeNetImpact", "brl", { kind: "cumulative", of: "netImpact" }),
  ],
};

// Today's inputs (one scenario of the ledger) as the tree's input values.
// The horizon isn't an input: it's how many months the evaluator runs.
export function retentionInputValues(inputs: RetentionCaseInputs): InputValues {
  const values: InputValues = new Map();
  values.set("launchMonth", everyMonth(decimalFromInteger(inputs.launchMonth)));
  values.set("activeCustomersAtStart", everyMonth(inputs.activeCustomersAtStart));
  values.set("baselineMonthlyRetention", everyMonth(inputs.baselineMonthlyRetention));
  values.set("baselineRetentionTrendPerMonth", everyMonth(inputs.baselineRetentionTrendPerMonth));
  values.set("chatbotUserShare", everyMonth(inputs.chatbotUserShare));
  values.set("chatbotPixAdoption", everyMonth(inputs.chatbotPixAdoption));
  values.set("retentionGainAmongFeatureUsers", everyMonth(inputs.retentionGainAmongFeatureUsers));
  values.set("averageBalancePerCustomer", everyMonth(inputs.averageBalancePerCustomer));
  values.set("monthlyYieldKeptOnBalances", everyMonth(inputs.monthlyYieldKeptOnBalances));
  values.set("monthlyCardSpendPerCustomer", everyMonth(inputs.monthlyCardSpendPerCustomer));
  values.set("interchangeRate", everyMonth(inputs.interchangeRate));
  values.set("pixConversationsPerFeatureUserPerMonth", everyMonth(inputs.pixConversationsPerFeatureUserPerMonth));
  values.set("aiCostPerConversation", everyMonth(inputs.aiCostPerConversation));
  values.set("pixValuePerFeatureUserPerMonth", everyMonth(inputs.pixValuePerFeatureUserPerMonth));
  values.set("fraudAndErrorLossRate", everyMonth(inputs.fraudAndErrorLossRate));
  values.set("squadMonthlyCost", everyMonth(inputs.squadMonthlyCost));
  values.set("payrollChargeRate", everyMonth(inputs.payrollChargeRate));
  values.set("revenueTaxRate", everyMonth(inputs.revenueTaxRate));
  values.set("oneOffSecurityCost", everyMonth(inputs.oneOffSecurityCost));
  return values;
}
