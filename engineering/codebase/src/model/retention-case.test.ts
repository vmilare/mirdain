import { describe, expect, it } from "vitest";
import { decimalFromString, sumDecimals } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { smallCaseInputs } from "./fixtures/small-case.ts";
import { tarumaBaseInputs } from "./fixtures/taruma.ts";
import { monthlyCostPerFeatureUser, monthlyRevenuePerCustomer, PNL_LINES, runRetentionCase } from "./retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "./retention-case.ts";
import { expectDecimal, itemAt } from "./test-helpers.ts";

describe("unit economics", (): void => {
  it("adds float and interchange income per retained customer", (): void => {
    expectDecimal(monthlyRevenuePerCustomer(smallCaseInputs()), "15");
  });

  it("adds AI cost and losses per feature user", (): void => {
    expectDecimal(monthlyCostPerFeatureUser(smallCaseInputs()), "1.1");
  });
});

describe("runRetentionCase", (): void => {
  it("charges only the squad and the one-off cost before launch", (): void => {
    const month1: PnlMonth = itemAt(runRetentionCase(smallCaseInputs()), 0);

    expectDecimal(month1.grossRevenue, "0");
    expectDecimal(month1.aiCost, "0");
    expectDecimal(month1.squadCost, "18000");
    expectDecimal(month1.securityCost, "5000");
    expectDecimal(month1.netImpact, "-23000");
  });

  it("builds every line of a live month", (): void => {
    // 22.5 incremental customers, 427.5 feature users (see the bridge tests).
    const month2: PnlMonth = itemAt(runRetentionCase(smallCaseInputs()), 1);

    expectDecimal(month2.floatIncome, "225"); // 22.5 × 1000 × 0.01
    expectDecimal(month2.interchangeIncome, "112.5"); // 22.5 × 500 × 0.01
    expectDecimal(month2.grossRevenue, "337.5");
    expectDecimal(month2.revenueTaxes, "33.75");
    expectDecimal(month2.netRevenue, "303.75");
    expectDecimal(month2.aiCost, "427.5"); // 427.5 × 2 × 0.5
    expectDecimal(month2.fraudAndErrorLosses, "42.75"); // 427.5 × 100 × 0.001
    expectDecimal(month2.securityCost, "0");
    expectDecimal(month2.totalCosts, "18470.25");
    expectDecimal(month2.netImpact, "-18166.5");
  });

  it("accumulates the net impact", (): void => {
    const rows: PnlMonth[] = runRetentionCase(smallCaseInputs());

    expectDecimal(itemAt(rows, 1).cumulativeNetImpact, "-41166.5");
    expectDecimal(itemAt(rows, 2).cumulativeNetImpact, "-59051.3");
  });

  it("refuses an input out of range, naming it", (): void => {
    const inputs: RetentionCaseInputs = smallCaseInputs();
    inputs.chatbotPixAdoption = decimalFromString("1.2");

    expect((): PnlMonth[] => runRetentionCase(inputs)).toThrow("Chatbot Pix adoption");
  });

  it("lists every P&L line exactly once in PNL_LINES", (): void => {
    const month1: PnlMonth = itemAt(runRetentionCase(smallCaseInputs()), 0);
    const linesInRow: string[] = Object.keys(month1).filter((key: string): boolean => key !== "month");

    expect([...PNL_LINES].sort()).toEqual(linesInRow.sort());
  });

  it("gives the same output for the same input", (): void => {
    const first: PnlMonth[] = runRetentionCase(tarumaBaseInputs());
    const second: PnlMonth[] = runRetentionCase(tarumaBaseInputs());

    expect(first).toEqual(second);
  });
});

// Expected values were computed independently with Python's decimal module
// (28 digits, round half even), repeating the same operations in the same
// order. Matching to the last digit shows both libraries round alike.
describe("runRetentionCase on Tarumã's base case", (): void => {
  const rows: PnlMonth[] = runRetentionCase(tarumaBaseInputs());

  it("matches the independent calculation in the launch month", (): void => {
    const month4: PnlMonth = itemAt(rows, 3);

    expectDecimal(month4.incrementalCustomers, "4010.15411916");
    expectDecimal(month4.featureUsers, "398649.4209856956");
    expectDecimal(month4.cumulativeNetImpact, "-1307521.811863088736");
  });

  it("matches the independent calculation after rounding starts", (): void => {
    const month12: PnlMonth = itemAt(rows, 11);
    const month36: PnlMonth = itemAt(rows, 35);

    expectDecimal(month12.netImpact, "224449.5882608084928003948313");
    expectDecimal(month36.incrementalCustomers, "80084.560505811634434708633");
    expectDecimal(month36.cumulativeNetImpact, "18625318.27793997292195973380");
  });

  it("keeps the cumulative line equal to the sum of the monthly lines", (): void => {
    const netImpacts: Decimal[] = [];
    for (const row of rows) {
      netImpacts.push(row.netImpact);
    }

    expect(sumDecimals(netImpacts).equals(itemAt(rows, 35).cumulativeNetImpact)).toBe(true);
  });
});
