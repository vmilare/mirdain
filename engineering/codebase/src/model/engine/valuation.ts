import type { DriverTree, NodeId, TreeNode } from "./tree.ts";
import { STANDARD_RETENTION_TREE } from "./standard-retention-tree.ts";

// The feature's effect on the company's value, two ways side by side (PRD 06
// R9, decision log 2026-11-12):
// - DCF: the present value of the incremental free cash flow, at Finance's
//   monthly discount rate.
// - EV/Sales: the last 12 months of incremental revenue × an EV/Sales
//   multiple. The multiple is a found assumption with a source, a date and a
//   range; the model only multiplies (core principle 1).
// A whole-company multiple applied to one feature overstates it, which is
// why the two are always shown together.

// The ids of the two new inputs and the three nodes the valuation adds.
export interface ValuationNodeIds {
  discountRate: NodeId;
  multiple: NodeId;
  presentValue: NodeId;
  trailingRevenue: NodeId;
  evSalesValue: NodeId;
}

export const VALUATION_NODES: ValuationNodeIds = {
  discountRate: "monthlyDiscountRate",
  multiple: "evSalesMultiple",
  presentValue: "presentValueOfFreeCashFlow",
  trailingRevenue: "trailingTwelveMonthRevenue",
  evSalesValue: "evSalesValue",
};

export interface ValuationSources {
  // The node holding the incremental free cash flow, month by month.
  freeCashFlow: NodeId;
  // The node holding the incremental revenue used for EV/Sales.
  revenue: NodeId;
}

// A copy of the tree with the valuation nodes added; the original tree is
// left as it was.
export function withValuation(tree: DriverTree, sources: ValuationSources): DriverTree {
  const added: TreeNode[] = [
    { id: VALUATION_NODES.discountRate, unit: "rate", bound: "fraction", operation: { kind: "input" } },
    { id: VALUATION_NODES.multiple, unit: "multiple", bound: "non-negative", operation: { kind: "input" } },
    {
      id: VALUATION_NODES.presentValue,
      unit: "brl",
      bound: "none",
      operation: { kind: "present-value", of: sources.freeCashFlow, ratePerMonth: VALUATION_NODES.discountRate },
    },
    {
      id: VALUATION_NODES.trailingRevenue,
      unit: "brl",
      bound: "none",
      operation: { kind: "trailing-12", of: sources.revenue },
    },
    {
      id: VALUATION_NODES.evSalesValue,
      unit: "brl",
      bound: "none",
      operation: { kind: "product", factors: [VALUATION_NODES.trailingRevenue, VALUATION_NODES.multiple] },
    },
  ];
  return { name: `${tree.name}-with-valuation`, nodes: tree.nodes.concat(added) };
}

// The standard case, valued. In this case the free cash flow is the net
// impact: the initiative has no capital expenditure or working capital of
// its own. Revenue for EV/Sales is net revenue (receita líquida), the base
// Brazilian analysts use for revenue multiples.
export const STANDARD_RETENTION_TREE_WITH_VALUATION: DriverTree = withValuation(STANDARD_RETENTION_TREE, {
  freeCashFlow: "netImpact",
  revenue: "netRevenue",
});
