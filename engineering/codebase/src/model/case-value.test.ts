import { describe, expect, it } from "vitest";
import { decimalFromString, ONE, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { monthlyRateFromAnnual, valueCase } from "./case-value.ts";
import { tarumaBaseInputs } from "./fixtures/taruma.ts";
import { runRetentionCase } from "./retention-case.ts";
import type { PnlMonth } from "./retention-case.ts";

const TWENTY_PERCENT: Decimal = decimalFromString("0.2");
const FOUR: Decimal = decimalFromString("4");

describe("a monthly rate from an annual one", (): void => {
  it("compounds back to the annual rate over twelve months", (): void => {
    const monthly: Decimal = monthlyRateFromAnnual(TWENTY_PERCENT);
    expect(ONE.plus(monthly).pow(12).minus(ONE).toDecimalPlaces(12).toString()).toBe("0.2");
  });

  it("is less than the annual rate divided by twelve", (): void => {
    expect(monthlyRateFromAnnual(TWENTY_PERCENT).lessThan(TWENTY_PERCENT.dividedBy(12))).toBe(true);
  });

  it("is zero for a zero rate", (): void => {
    expect(monthlyRateFromAnnual(ZERO).isZero()).toBe(true);
  });
});

describe("the value of Tarumã's case", (): void => {
  const rows: PnlMonth[] = runRetentionCase(tarumaBaseInputs());
  const monthly: Decimal = monthlyRateFromAnnual(TWENTY_PERCENT);

  it("discounts each month's net impact at the end of that month, checked by an independent sum", (): void => {
    let expected: Decimal = ZERO;
    for (const row of rows) {
      expected = expected.plus(row.netImpact.dividedBy(ONE.plus(monthly).pow(row.month)));
    }
    const value: Decimal = valueCase(tarumaBaseInputs(), { annualDiscountRate: TWENTY_PERCENT, evSalesMultiple: FOUR }).presentValue;
    expect(value.toDecimalPlaces(6).toString()).toBe(expected.toDecimalPlaces(6).toString());
  });

  it("values EV/Sales as the last twelve months of net revenue times the multiple", (): void => {
    let lastYear: Decimal = ZERO;
    for (const row of rows.slice(-12)) {
      lastYear = lastYear.plus(row.netRevenue);
    }
    const value: Decimal = valueCase(tarumaBaseInputs(), { annualDiscountRate: TWENTY_PERCENT, evSalesMultiple: FOUR }).evSalesValue;
    expect(value.toString()).toBe(lastYear.times(FOUR).toString());
  });

  it("is worth less than its undiscounted net impact once it pays back", (): void => {
    const undiscounted: Decimal = rows[rows.length - 1]?.cumulativeNetImpact ?? ZERO;
    const value: Decimal = valueCase(tarumaBaseInputs(), { annualDiscountRate: TWENTY_PERCENT, evSalesMultiple: FOUR }).presentValue;
    expect(value.lessThan(undiscounted)).toBe(true);
  });
});
