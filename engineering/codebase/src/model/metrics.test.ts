import { describe, expect, it } from "vitest";
import { ModelInputError } from "./checks.ts";
import { decimalFromString, ONE } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import {
  averageActiveUsers,
  customerAcquisitionCost,
  marginPerActiveUser,
  monthlyRetention,
  predictedLtv,
  revenuePerActiveUser,
  STANDARD_DISCOUNT_RATE,
  STANDARD_LTV_HORIZON_MONTHS,
} from "./metrics.ts";
import { expectDecimal } from "./test-helpers.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

// Hand-worked with Tarumã's Digital account, October 2026 (demo data):
// active 1,495,275 at the start, 1,521,893 at the end; revenue
// R$ 12,672,105.60; cost to serve R$ 4,827,468.80; 37,382 churned;
// 64,000 new; acquisition spend R$ 3,392,000.
describe("per-user figures", (): void => {
  const average: Decimal = averageActiveUsers(d("1495275"), d("1521893"));

  it("divide by the month's average base", (): void => {
    expectDecimal(average, "1508584");
    expectDecimal(revenuePerActiveUser(d("12672105.60"), average), "8.4");
    expectDecimal(marginPerActiveUser(d("12672105.60"), d("4827468.80"), average), "5.2");
  });

  it("refuse a month with no active users", (): void => {
    expect((): Decimal => revenuePerActiveUser(d("100"), d("0"))).toThrow(ModelInputError);
  });
});

describe("monthlyRetention", (): void => {
  it("is 1 − churned ÷ active at the start", (): void => {
    // 37,382 ÷ 1,495,275 = 0.0250... → 97.5%
    expect(monthlyRetention(d("37382"), d("1495275")).toDecimalPlaces(4).toString()).toBe("0.975");
  });

  it("refuses more churned users than there were, and an empty start", (): void => {
    expect((): Decimal => monthlyRetention(d("11"), d("10"))).toThrow(/between 0 and 1/);
    expect((): Decimal => monthlyRetention(d("0"), d("0"))).toThrow(ModelInputError);
  });
});

describe("predictedLtv", (): void => {
  it("matches PRD 01's worked example: R$ 4.50 a month, 97.5% retention, 1.2%, 36 months → about R$ 91", (): void => {
    const ltv: Decimal = predictedLtv(d("4.50"), d("0.975"), STANDARD_DISCOUNT_RATE, STANDARD_LTV_HORIZON_MONTHS);

    expect(ltv.toDecimalPlaces(0).toString()).toBe("91");
  });

  it("equals the closed form of a geometric series, margin × (1 − q^H) ÷ (1 − q) with q = r ÷ (1 + d)", (): void => {
    const margin: Decimal = d("5.2");
    const retention: Decimal = d("0.975");
    const q: Decimal = retention.dividedBy(ONE.plus(STANDARD_DISCOUNT_RATE));
    const closedForm: Decimal = margin.times(ONE.minus(q.pow(36))).dividedBy(ONE.minus(q));

    const ltv: Decimal = predictedLtv(margin, retention, STANDARD_DISCOUNT_RATE, 36);

    // Same to 20 decimal places: the loop and the formula round differently
    // only in the last digits.
    expect(ltv.toDecimalPlaces(20).toString()).toBe(closedForm.toDecimalPlaces(20).toString());
  });

  it("is the margin times the horizon with full retention and no discount", (): void => {
    expectDecimal(predictedLtv(d("10"), ONE, d("0"), 12), "120");
  });

  it("counts this month only with a one-month horizon", (): void => {
    expectDecimal(predictedLtv(d("4.5"), d("0.5"), d("0.1"), 1), "4.5");
  });

  it("refuses a retention above 100% and a horizon outside 1 to 120", (): void => {
    expect((): Decimal => predictedLtv(d("1"), d("1.01"), d("0"), 12)).toThrow(ModelInputError);
    expect((): Decimal => predictedLtv(d("1"), d("0.9"), d("0"), 0)).toThrow(ModelInputError);
  });
});

describe("customerAcquisitionCost", (): void => {
  it("is spend ÷ new users", (): void => {
    expectDecimal(customerAcquisitionCost(d("3392000"), d("64000")), "53");
  });

  it("refuses a month with no new users", (): void => {
    expect((): Decimal => customerAcquisitionCost(d("1000"), d("0"))).toThrow(/at least one new user/);
  });
});
