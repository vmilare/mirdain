import type { Decimal } from "../decimal.ts";
import type { PnlLine, PnlMonth, RetentionCaseInputs } from "../retention-case.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import { evaluateTree, seriesOf, valueIn } from "./evaluate.ts";
import type { InputValues, TreeResult } from "./evaluate.ts";
import { withInput } from "./results.ts";
import { retentionInputValues, STANDARD_RETENTION_TREE } from "./standard-retention-tree.ts";
import type { NodeId } from "./tree.ts";
import { STANDARD_RETENTION_TREE_WITH_VALUATION, VALUATION_NODES } from "./valuation.ts";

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

// The standard case with its valuation nodes (valuation.ts), checked once.
const CHECKED_VALUED_TREE: CheckedTree = checkTree(STANDARD_RETENTION_TREE_WITH_VALUATION);

// The case's value two ways, at its last month: the present value of the
// incremental free cash flow at a monthly discount rate, and the trailing 12
// months of incremental net revenue × an EV/Sales multiple.
export interface StandardTreeValue {
  presentValue: Decimal;
  evSalesValue: Decimal;
}

export function valueStandardTree(inputs: RetentionCaseInputs, monthlyDiscountRate: Decimal, evSalesMultiple: Decimal): StandardTreeValue {
  const values: InputValues = withInput(
    withInput(retentionInputValues(inputs), VALUATION_NODES.discountRate, monthlyDiscountRate),
    VALUATION_NODES.multiple,
    evSalesMultiple,
  );
  const result: TreeResult = evaluateTree(CHECKED_VALUED_TREE, values, inputs.horizonMonths);
  return {
    presentValue: valueIn(result, VALUATION_NODES.presentValue, inputs.horizonMonths),
    evSalesValue: valueIn(result, VALUATION_NODES.evSalesValue, inputs.horizonMonths),
  };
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
