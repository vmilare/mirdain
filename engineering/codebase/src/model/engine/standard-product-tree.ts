import type { Decimal } from "../decimal.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import { everyMonth } from "./evaluate.ts";
import type { InputValues } from "./evaluate.ts";
import type { DriverTree, NodeBound, NodeId, NodeUnit, Operation, TreeNode } from "./tree.ts";

// The product's own business as a driver tree (PRD 04): a payment account
// as it runs today, with no feature on top. Its inputs are the product's
// value levers; its result is the contribution margin it earns. The lever
// map moves each input across its range and ranks the levers by how much
// this result changes (engine/results.ts, rankInputsBySwing).
//
// Customers are a stock: each month the ones who stay, plus the new ones.
// Revenue is earned on the customers at the end of each month: the yield
// the company keeps on their balances and the interchange on their card
// spend. Every figure is monthly, in BRL.

function input(id: NodeId, unit: NodeUnit, bound: NodeBound): TreeNode {
  return { id: id, unit: unit, bound: bound, operation: { kind: "input" } };
}

function formula(id: NodeId, unit: NodeUnit, operation: Operation, bound: NodeBound = "none"): TreeNode {
  return { id: id, unit: unit, bound: bound, operation: operation };
}

export const STANDARD_PRODUCT_TREE: DriverTree = {
  name: "standard-payment-account",
  nodes: [
    // ---------- Inputs: the product's levers ----------
    input("activeUsersAtStart", "customers", "non-negative"),
    input("monthlyRetention", "rate", "fraction"),
    input("retentionTrendPerMonth", "rate", "none"),
    input("newUsersPerMonth", "customers", "non-negative"),
    input("averageBalancePerUser", "brl", "non-negative"),
    input("monthlyYieldKeptOnBalances", "rate", "fraction"),
    input("cardSpendPerUser", "brl", "non-negative"),
    input("interchangeRate", "rate", "fraction"),
    input("costToServePerUser", "brl", "non-negative"),
    input("customerAcquisitionCost", "brl", "non-negative"),
    input("revenueTaxRate", "rate", "fraction"),
    input("fixedCostsPerMonth", "brl", "non-negative"),
    input("incomeTaxRate", "rate", "fraction"),

    // ---------- Customers ----------
    // Competition can erode retention a little every month (the trend).
    formula("retention", "rate", { kind: "trend", start: "monthlyRetention", slopePerMonth: "retentionTrendPerMonth" }, "fraction"),
    formula("activeUsers", "customers", { kind: "stock", startValue: "activeUsersAtStart", rate: "retention", inflow: "newUsersPerMonth" }),

    // ---------- Revenue ----------
    formula("floatIncome", "brl", { kind: "product", factors: ["activeUsers", "averageBalancePerUser", "monthlyYieldKeptOnBalances"] }),
    formula("interchangeIncome", "brl", { kind: "product", factors: ["activeUsers", "cardSpendPerUser", "interchangeRate"] }),
    formula("grossRevenue", "brl", { kind: "sum", terms: ["floatIncome", "interchangeIncome"] }),
    formula("revenueTaxes", "brl", { kind: "product", factors: ["grossRevenue", "revenueTaxRate"] }),
    formula("netRevenue", "brl", { kind: "difference", from: "grossRevenue", subtract: "revenueTaxes" }),

    // ---------- Costs ----------
    formula("costToServe", "brl", { kind: "product", factors: ["activeUsers", "costToServePerUser"] }),
    formula("acquisitionCost", "brl", { kind: "product", factors: ["newUsersPerMonth", "customerAcquisitionCost"] }),
    formula("totalCosts", "brl", { kind: "sum", terms: ["costToServe", "acquisitionCost"] }),

    // ---------- Result ----------
    formula("contribution", "brl", { kind: "difference", from: "netRevenue", subtract: "totalCosts" }),
    formula("cumulativeContribution", "brl", { kind: "cumulative", of: "contribution" }),

    // ---------- Net profit (founder, 2026-12-02) ----------
    // The contribution pays the product's fixed costs; tax is due on what's
    // left. Simplification: a month with a loss gets a tax credit, as if
    // the loss offset profit elsewhere in the company right away.
    formula("profitBeforeTax", "brl", { kind: "difference", from: "contribution", subtract: "fixedCostsPerMonth" }),
    formula("incomeTax", "brl", { kind: "product", factors: ["profitBeforeTax", "incomeTaxRate"] }),
    formula("netProfit", "brl", { kind: "difference", from: "profitBeforeTax", subtract: "incomeTax" }),
    formula("cumulativeNetProfit", "brl", { kind: "cumulative", of: "netProfit" }),
  ],
};

export const CHECKED_PRODUCT_TREE: CheckedTree = checkTree(STANDARD_PRODUCT_TREE);

// What the lever map ranks by (PRD 04, R3, founder 2026-11-18): the
// contribution added up over the case's horizon, read in its last month.
export const PRODUCT_RESULT_NODE: NodeId = "cumulativeContribution";
export const PRODUCT_HORIZON_MONTHS: number = 36;

// The time frames the value drivers can be read over (founder, 2026-12-02).
// Each result is added up over the chosen months, never read in one month.
export const PRODUCT_HORIZONS: number[] = [6, 12, 24, 36];

// The value drivers' second view (founder, 2026-12-02): how each lever moves
// the product's net profit over the same time frame.
export const PRODUCT_NET_PROFIT_NODE: NodeId = "cumulativeNetProfit";

// One value per lever: today's, or one end of its range.
export interface ProductInputs {
  activeUsersAtStart: Decimal;
  monthlyRetention: Decimal;
  retentionTrendPerMonth: Decimal;
  newUsersPerMonth: Decimal;
  averageBalancePerUser: Decimal;
  monthlyYieldKeptOnBalances: Decimal;
  cardSpendPerUser: Decimal;
  interchangeRate: Decimal;
  costToServePerUser: Decimal;
  customerAcquisitionCost: Decimal;
  revenueTaxRate: Decimal;
  fixedCostsPerMonth: Decimal;
  incomeTaxRate: Decimal;
}

// The product tree's input ids, in the order the tree lists them. The type
// keeps it in step with ProductInputs: a lever added to one and not the
// other doesn't compile.
export const PRODUCT_INPUT_IDS: (keyof ProductInputs)[] = [
  "activeUsersAtStart",
  "monthlyRetention",
  "retentionTrendPerMonth",
  "newUsersPerMonth",
  "averageBalancePerUser",
  "monthlyYieldKeptOnBalances",
  "cardSpendPerUser",
  "interchangeRate",
  "costToServePerUser",
  "customerAcquisitionCost",
  "revenueTaxRate",
  "fixedCostsPerMonth",
  "incomeTaxRate",
];

// The levers' values as the tree's input values: the same every month.
export function productInputValues(inputs: ProductInputs): InputValues {
  const values: InputValues = new Map();
  for (const id of PRODUCT_INPUT_IDS) {
    values.set(id, everyMonth(inputs[id]));
  }
  return values;
}
