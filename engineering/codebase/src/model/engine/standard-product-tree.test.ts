import { describe, expect, it } from "vitest";
import { decimalFromString, ONE } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { evaluateTree, seriesOf, valueIn } from "./evaluate.ts";
import { inputsFeeding } from "./results.ts";
import type { TreeResult } from "./evaluate.ts";
import {
  CHECKED_PRODUCT_TREE,
  PRODUCT_HORIZON_MONTHS,
  PRODUCT_INPUT_IDS,
  PRODUCT_RESULT_NODE,
  PRODUCT_NET_PROFIT_NODE,
  STANDARD_PRODUCT_TREE,
  productInputValues,
} from "./standard-product-tree.ts";
import type { ProductInputs } from "./standard-product-tree.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

// Tarumã's digital account in October 2026 (demo data, fictional).
function taruma(): ProductInputs {
  return {
    activeUsersAtStart: d("4000000"),
    monthlyRetention: d("0.985"),
    retentionTrendPerMonth: d("0"),
    newUsersPerMonth: d("101000"),
    averageBalancePerUser: d("2000"),
    monthlyYieldKeptOnBalances: d("0.007"),
    cardSpendPerUser: d("1200"),
    interchangeRate: d("0.007"),
    costToServePerUser: d("4.8"),
    customerAcquisitionCost: d("53"),
    revenueTaxRate: d("0.1125"),
    fixedCostsPerMonth: d("28000000"),
    incomeTaxRate: d("0.34"),
  };
}

function run(inputs: ProductInputs, months: number): TreeResult {
  return evaluateTree(CHECKED_PRODUCT_TREE, productInputValues(inputs), months);
}

describe("the product tree", (): void => {
  it("has one input per lever, and nothing a feature adds", (): void => {
    const inputs: string[] = STANDARD_PRODUCT_TREE.nodes
      .filter((node: (typeof STANDARD_PRODUCT_TREE.nodes)[number]): boolean => node.operation.kind === "input")
      .map((node: (typeof STANDARD_PRODUCT_TREE.nodes)[number]): string => node.id);
    expect(inputs).toEqual(PRODUCT_INPUT_IDS);
    expect(inputs).not.toContain("chatbotPixAdoption");
  });

  it("computes month 1 by hand", (): void => {
    // Users: 4,000,000 × 0.985 + 101,000 = 4,041,000.
    // Revenue per user: 2,000 × 0.007 + 1,200 × 0.007 = 14 + 8.40 = 22.40.
    // Gross 4,041,000 × 22.40 = 90,518,400; taxes 11.25% = 10,183,320;
    // net 80,335,080. Cost to serve 4,041,000 × 4.80 = 19,396,800;
    // acquisition 101,000 × 53 = 5,353,000. Contribution 55,585,280.
    const result: TreeResult = run(taruma(), 1);
    expect(valueIn(result, "activeUsers", 1).toString()).toBe("4041000");
    expect(valueIn(result, "grossRevenue", 1).toString()).toBe("90518400");
    expect(valueIn(result, "netRevenue", 1).toString()).toBe("80335080");
    expect(valueIn(result, "totalCosts", 1).toString()).toBe("24749800");
    expect(valueIn(result, "contribution", 1).toString()).toBe("55585280");
  });

  it("grows customers as a stock that matches its closed form", (): void => {
    // With a constant rate r and inflow n, after t months:
    //   users(t) = r^t × start + n × (1 − r^t) ÷ (1 − r)
    const inputs: ProductInputs = taruma();
    const users: Decimal[] = seriesOf(run(inputs, PRODUCT_HORIZON_MONTHS), "activeUsers");
    const r: Decimal = inputs.monthlyRetention;
    const rToT: Decimal = r.pow(PRODUCT_HORIZON_MONTHS);
    const closedForm: Decimal = rToT.times(inputs.activeUsersAtStart).plus(inputs.newUsersPerMonth.times(ONE.minus(rToT)).dividedBy(ONE.minus(r)));
    const last: Decimal | undefined = users[PRODUCT_HORIZON_MONTHS - 1];
    expect(last?.minus(closedForm).abs().lessThan(d("0.000001"))).toBe(true);
  });

  // A sanity check on the size, not a hand calculation: customers grow from
  // 4.0M to about 5.1M (new users outrun churn, as in the last 12 months),
  // earning about R$ 15 a month each after tax and cost to serve, so the
  // contribution adds up to about R$ 2.3 billion over 36 months.
  it("adds the contribution up to month 36, about R$ 2.3 billion for Tarumã", (): void => {
    const result: TreeResult = run(taruma(), PRODUCT_HORIZON_MONTHS);
    let total: Decimal = d("0");
    for (const month of seriesOf(result, "contribution")) {
      total = total.plus(month);
    }
    const reported: Decimal = valueIn(result, PRODUCT_RESULT_NODE, PRODUCT_HORIZON_MONTHS);
    expect(reported.equals(total)).toBe(true);
    expect(reported.greaterThan(d("2200000000"))).toBe(true);
    expect(reported.lessThan(d("2500000000"))).toBe(true);
  });

  it("takes net profit from the contribution, less fixed costs and the tax on what's left", (): void => {
    const result: TreeResult = run(taruma(), 1);
    const contribution: Decimal = valueIn(result, "contribution", 1);
    const beforeTax: Decimal = contribution.minus(d("28000000"));
    expect(valueIn(result, "netProfit", 1).equals(beforeTax.minus(beforeTax.times(d("0.34"))))).toBe(true);
    let total: Decimal = d("0");
    for (const month of seriesOf(run(taruma(), PRODUCT_HORIZON_MONTHS), "netProfit")) {
      total = total.plus(month);
    }
    expect(valueIn(run(taruma(), PRODUCT_HORIZON_MONTHS), PRODUCT_NET_PROFIT_NODE, PRODUCT_HORIZON_MONTHS).equals(total)).toBe(true);
  });

  it("knows from its structure which levers can move each result", (): void => {
    const contribution: Set<string> = inputsFeeding(CHECKED_PRODUCT_TREE, PRODUCT_RESULT_NODE);
    const netProfit: Set<string> = inputsFeeding(CHECKED_PRODUCT_TREE, PRODUCT_NET_PROFIT_NODE);
    expect(contribution.has("revenueTaxRate")).toBe(true);
    expect(contribution.has("fixedCostsPerMonth")).toBe(false);
    expect(contribution.has("incomeTaxRate")).toBe(false);
    expect([...netProfit].sort()).toEqual([...PRODUCT_INPUT_IDS].sort());
    // Revenue never reads a cost or the tax on profit.
    const revenue: Set<string> = inputsFeeding(CHECKED_PRODUCT_TREE, "grossRevenue");
    expect(revenue.has("costToServePerUser")).toBe(false);
    expect(revenue.has("revenueTaxRate")).toBe(false);
  });

  it("loses customers faster when the trend erodes retention", (): void => {
    const steady: Decimal = valueIn(run(taruma(), PRODUCT_HORIZON_MONTHS), PRODUCT_RESULT_NODE, PRODUCT_HORIZON_MONTHS);
    const eroding: ProductInputs = { ...taruma(), retentionTrendPerMonth: d("-0.0003") };
    const eroded: Decimal = valueIn(run(eroding, PRODUCT_HORIZON_MONTHS), PRODUCT_RESULT_NODE, PRODUCT_HORIZON_MONTHS);
    expect(eroded.lessThan(steady)).toBe(true);
  });
});
