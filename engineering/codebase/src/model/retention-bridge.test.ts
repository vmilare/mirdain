import { describe, expect, it } from "vitest";
import { decimalFromString } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { baselineRetentionInMonth, projectCustomers } from "./retention-bridge.ts";
import type { CustomerMonth, RetentionBridgeInputs } from "./retention-bridge.ts";
import { itemAt } from "./test-helpers.ts";

// Small round numbers, so every expected value can be checked by hand.
function smallInputs(): RetentionBridgeInputs {
  return {
    horizonMonths: 3,
    launchMonth: 2,
    activeCustomersAtStart: decimalFromString("1000"),
    baselineMonthlyRetention: decimalFromString("0.9"),
    baselineRetentionTrendPerMonth: decimalFromString("0"),
    featureUserShare: decimalFromString("0.5"),
    retentionGainAmongFeatureUsers: decimalFromString("0.05"),
  };
}

describe("baselineRetentionInMonth", (): void => {
  it("starts at the baseline rate and moves by the trend each month", (): void => {
    const baseline: Decimal = decimalFromString("0.9");
    const trend: Decimal = decimalFromString("-0.01");

    expect(baselineRetentionInMonth(baseline, trend, 1).toString()).toBe("0.9");
    expect(baselineRetentionInMonth(baseline, trend, 2).toString()).toBe("0.89");
    expect(baselineRetentionInMonth(baseline, trend, 3).toString()).toBe("0.88");
  });
});

describe("projectCustomers", (): void => {
  it("returns one row per month of the horizon", (): void => {
    const months: CustomerMonth[] = projectCustomers(smallInputs());

    expect(months.map((row: CustomerMonth): number => row.month)).toEqual([1, 2, 3]);
  });

  it("keeps both worlds equal before launch", (): void => {
    // Month 1: 1000 × 0.9 = 900 in both worlds.
    const month1: CustomerMonth = itemAt(projectCustomers(smallInputs()), 0);

    expect(month1.customersWithout.toString()).toBe("900");
    expect(month1.customersWith.toString()).toBe("900");
    expect(month1.featureUsers.toString()).toBe("0");
    expect(month1.incrementalCustomers.toString()).toBe("0");
  });

  it("adds the retention gain to feature users from launch", (): void => {
    // Month 2: without = 810. Feature users = 450 × 0.95 = 427.5,
    // others = 450 × 0.9 = 405, so with = 832.5 and the gap is 22.5.
    const month2: CustomerMonth = itemAt(projectCustomers(smallInputs()), 1);

    expect(month2.customersWithout.toString()).toBe("810");
    expect(month2.featureUsers.toString()).toBe("427.5");
    expect(month2.customersWith.toString()).toBe("832.5");
    expect(month2.incrementalCustomers.toString()).toBe("22.5");
  });

  it("compounds the gap month after month", (): void => {
    // Month 3: without = 729. Feature users = 427.5 × 0.95 = 406.125,
    // others = 405 × 0.9 = 364.5, so with = 770.625 and the gap is 41.625.
    const month3: CustomerMonth = itemAt(projectCustomers(smallInputs()), 2);

    expect(month3.customersWith.toString()).toBe("770.625");
    expect(month3.incrementalCustomers.toString()).toBe("41.625");
  });

  it("erodes the baseline in both worlds when the trend is negative", (): void => {
    const inputs: RetentionBridgeInputs = smallInputs();
    inputs.launchMonth = 3;
    inputs.baselineRetentionTrendPerMonth = decimalFromString("-0.1");

    // Month 1: 1000 × 0.9 = 900. Month 2: 900 × 0.8 = 720.
    const month2: CustomerMonth = itemAt(projectCustomers(inputs), 1);

    expect(month2.baselineRetention.toString()).toBe("0.8");
    expect(month2.customersWithout.toString()).toBe("720");
  });

  it("gives no incremental customers when the gain is zero", (): void => {
    const inputs: RetentionBridgeInputs = smallInputs();
    inputs.retentionGainAmongFeatureUsers = decimalFromString("0");

    for (const row of projectCustomers(inputs)) {
      expect(row.incrementalCustomers.isZero()).toBe(true);
    }
  });

  it("refuses a trend that pushes retention below zero", (): void => {
    const inputs: RetentionBridgeInputs = smallInputs();
    inputs.baselineMonthlyRetention = decimalFromString("0.1");
    inputs.baselineRetentionTrendPerMonth = decimalFromString("-0.06");

    expect((): CustomerMonth[] => projectCustomers(inputs)).toThrow("Baseline retention in month 3");
  });

  it("refuses a gain that pushes feature users' retention above 100%", (): void => {
    const inputs: RetentionBridgeInputs = smallInputs();
    inputs.retentionGainAmongFeatureUsers = decimalFromString("0.2");

    expect((): CustomerMonth[] => projectCustomers(inputs)).toThrow("Feature users' retention in month 2");
  });

  it("refuses a launch month outside the horizon", (): void => {
    const inputs: RetentionBridgeInputs = smallInputs();
    inputs.launchMonth = 4;

    expect((): CustomerMonth[] => projectCustomers(inputs)).toThrow("Launch month");
  });
});
