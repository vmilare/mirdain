import { describe, expect, it } from "vitest";
import { decimalFromString, ONE, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { tarumaBaseInputs } from "../fixtures/taruma.ts";
import type { RetentionCaseInputs } from "../retention-case.ts";
import { expectDecimal } from "../test-helpers.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import { evaluateTree, everyMonth, seriesOf, valueIn } from "./evaluate.ts";
import type { InputValues, TreeResult } from "./evaluate.ts";
import { retentionInputValues, STANDARD_RETENTION_TREE } from "./standard-retention-tree.ts";
import { STANDARD_RETENTION_TREE_WITH_VALUATION, VALUATION_NODES, withValuation } from "./valuation.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

// A flat business: the same cash flow and revenue every month.
const FLAT: CheckedTree = checkTree(withValuation(
  {
    name: "flat",
    nodes: [
      { id: "cashFlow", unit: "brl", bound: "none", operation: { kind: "input" } },
      { id: "revenue", unit: "brl", bound: "none", operation: { kind: "input" } },
    ],
  },
  { freeCashFlow: "cashFlow", revenue: "revenue" },
));

function flatInputs(cashFlow: string, revenue: string, rate: string, multiple: string): InputValues {
  const inputs: InputValues = new Map();
  inputs.set("cashFlow", everyMonth(d(cashFlow)));
  inputs.set("revenue", everyMonth(d(revenue)));
  inputs.set(VALUATION_NODES.discountRate, everyMonth(d(rate)));
  inputs.set(VALUATION_NODES.multiple, everyMonth(d(multiple)));
  return inputs;
}

describe("valuation: DCF", (): void => {
  it("discounts R$ 100 a month for 12 months at 1% a month", (): void => {
    const result: TreeResult = evaluateTree(FLAT, flatInputs("100", "0", "0.01", "0"), 12);

    // Independent sum: Σ 100 ÷ 1.01^m, m = 1…12 (about R$ 1,125.51).
    let expected: Decimal = ZERO;
    for (let month: number = 1; month <= 12; month++) {
      expected = expected.plus(d("100").dividedBy(d("1.01").pow(month)));
    }
    expect(valueIn(result, VALUATION_NODES.presentValue, 12).toString()).toBe(expected.toString());
    expect(valueIn(result, VALUATION_NODES.presentValue, 12).toFixed(2)).toBe("1125.51");
  });

  it("equals the plain total when the discount rate is zero", (): void => {
    const result: TreeResult = evaluateTree(FLAT, flatInputs("100", "0", "0", "0"), 12);
    expectDecimal(valueIn(result, VALUATION_NODES.presentValue, 12), "1200");
  });
});

describe("valuation: EV/Sales", (): void => {
  it("values R$ 1.2 million of yearly revenue at 3× as R$ 3.6 million", (): void => {
    const result: TreeResult = evaluateTree(FLAT, flatInputs("0", "100000", "0", "3"), 12);
    expectDecimal(valueIn(result, VALUATION_NODES.trailingRevenue, 12), "1200000");
    expectDecimal(valueIn(result, VALUATION_NODES.evSalesValue, 12), "3600000");
  });

  it("uses fewer months before the first full year", (): void => {
    const result: TreeResult = evaluateTree(FLAT, flatInputs("0", "100000", "0", "3"), 12);
    expectDecimal(valueIn(result, VALUATION_NODES.evSalesValue, 6), "1800000");
  });
});

describe("valuation on the standard retention case", (): void => {
  const CHECKED: CheckedTree = checkTree(STANDARD_RETENTION_TREE_WITH_VALUATION);

  function valuedInputs(inputs: RetentionCaseInputs): InputValues {
    const values: InputValues = retentionInputValues(inputs);
    values.set(VALUATION_NODES.discountRate, everyMonth(d("0.012")));
    values.set(VALUATION_NODES.multiple, everyMonth(d("3")));
    return values;
  }

  it("leaves the standard tree itself unchanged", (): void => {
    expect(STANDARD_RETENTION_TREE.nodes.length).toBe(STANDARD_RETENTION_TREE_WITH_VALUATION.nodes.length - 5);
  });

  it("discounts the net impact month by month", (): void => {
    const inputs: RetentionCaseInputs = tarumaBaseInputs();
    const result: TreeResult = evaluateTree(CHECKED, valuedInputs(inputs), inputs.horizonMonths);

    let expected: Decimal = ZERO;
    const netImpact: Decimal[] = seriesOf(result, "netImpact");
    for (let index: number = 0; index < netImpact.length; index++) {
      const flow: Decimal | undefined = netImpact[index];
      if (flow !== undefined) {
        expected = expected.plus(flow.dividedBy(ONE.plus(d("0.012")).pow(index + 1)));
      }
    }
    expect(valueIn(result, VALUATION_NODES.presentValue, 36).toString()).toBe(expected.toString());
    // Discounting shrinks a positive total.
    expect(valueIn(result, VALUATION_NODES.presentValue, 36).lessThan(valueIn(result, "cumulativeNetImpact", 36))).toBe(true);
  });

  it("values the last 12 months of net revenue at the multiple", (): void => {
    const inputs: RetentionCaseInputs = tarumaBaseInputs();
    const result: TreeResult = evaluateTree(CHECKED, valuedInputs(inputs), inputs.horizonMonths);

    let lastYear: Decimal = ZERO;
    for (let month: number = 25; month <= 36; month++) {
      lastYear = lastYear.plus(valueIn(result, "netRevenue", month));
    }
    expect(valueIn(result, VALUATION_NODES.evSalesValue, 36).toString()).toBe(lastYear.times(d("3")).toString());
  });
});
