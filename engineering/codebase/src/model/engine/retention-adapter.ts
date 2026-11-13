import type { Decimal } from "../decimal.ts";
import type { PnlLine, PnlMonth, RetentionCaseInputs } from "../retention-case.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import { evaluateTree, seriesOf, valueIn } from "./evaluate.ts";
import type { TreeResult } from "./evaluate.ts";
import { retentionInputValues, STANDARD_RETENTION_TREE } from "./standard-retention-tree.ts";
import type { NodeId } from "./tree.ts";

// The adapter between the old shape and the engine: it takes today's
// RetentionCaseInputs, runs the standard tree, and gives back the same
// PnlMonth rows the rest of the app already reads. Callers (service, API,
// MCP, Excel, web) don't change; only what's behind runRetentionCase does.

// Checked once: the standard tree is a constant, so its order never changes.
export const CHECKED_STANDARD_TREE: CheckedTree = checkTree(STANDARD_RETENTION_TREE);

export function runStandardRetentionTree(inputs: RetentionCaseInputs): PnlMonth[] {
  return toPnlMonths(evaluateStandardTree(inputs));
}

// Any node of the standard tree, for months 1…H; e.g. the baseline retention
// the break-even search needs, which isn't a P&L line.
export function standardTreeSeries(inputs: RetentionCaseInputs, id: NodeId): Decimal[] {
  return seriesOf(evaluateStandardTree(inputs), id);
}

function evaluateStandardTree(inputs: RetentionCaseInputs): TreeResult {
  return evaluateTree(CHECKED_STANDARD_TREE, retentionInputValues(inputs), inputs.horizonMonths);
}

// Every P&L line is a node with the same name in the standard tree.
function toPnlMonths(result: TreeResult): PnlMonth[] {
  const rows: PnlMonth[] = [];
  for (let month: number = 1; month <= result.horizonMonths; month++) {
    rows.push(pnlMonth(result, month));
  }
  return rows;
}

function pnlMonth(result: TreeResult, month: number): PnlMonth {
  function line(id: PnlLine): Decimal {
    return valueIn(result, id, month);
  }
  return {
    month: month,
    customersWithout: line("customersWithout"),
    customersWith: line("customersWith"),
    featureUsers: line("featureUsers"),
    incrementalCustomers: line("incrementalCustomers"),
    floatIncome: line("floatIncome"),
    interchangeIncome: line("interchangeIncome"),
    grossRevenue: line("grossRevenue"),
    revenueTaxes: line("revenueTaxes"),
    netRevenue: line("netRevenue"),
    squadCost: line("squadCost"),
    aiCost: line("aiCost"),
    fraudAndErrorLosses: line("fraudAndErrorLosses"),
    securityCost: line("securityCost"),
    totalCosts: line("totalCosts"),
    netImpact: line("netImpact"),
    cumulativeNetImpact: line("cumulativeNetImpact"),
  };
}
