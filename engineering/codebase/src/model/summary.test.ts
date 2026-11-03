import { describe, expect, it } from "vitest";
import { decimalFromString, sumDecimals } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { smallCaseInputs } from "./fixtures/small-case.ts";
import { tarumaBaseInputs } from "./fixtures/taruma.ts";
import { runRetentionCase } from "./retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "./retention-case.ts";
import { summarizeByYear } from "./summary.ts";
import type { YearSummary } from "./summary.ts";
import { expectDecimal, itemAt } from "./test-helpers.ts";

describe("summarizeByYear", (): void => {
  it("adds flows and reads stocks at year end", (): void => {
    // The small case's 3 months (see retention-case.test.ts): net impact
    // −23000, −18166.5, −17884.8; 41.625 customers kept at month 3.
    const year1: YearSummary = itemAt(summarizeByYear(runRetentionCase(smallCaseInputs())), 0);

    expect(year1.months).toBe(3);
    expectDecimal(year1.netImpact, "-59051.3");
    expectDecimal(year1.customersKeptAtYearEnd, "41.625");
    expectDecimal(year1.cumulativeNetImpactAtYearEnd, "-59051.3");
  });

  it("splits a 36-month horizon into three full years that add up to the total", (): void => {
    const rows: PnlMonth[] = runRetentionCase(tarumaBaseInputs());
    const years: YearSummary[] = summarizeByYear(rows);
    const yearlyImpacts: Decimal[] = [];
    for (const year of years) {
      yearlyImpacts.push(year.netImpact);
    }

    // Not exactly equal: with 28-digit rounding, adding month by month and
    // adding year by year round at different moments, so the last digit can
    // differ (here by 10^-20 reais). Far below a cent, so it's checked to
    // 10^-15. Learning log 2026-10-29: "Rounded arithmetic isn't associative".
    const difference: Decimal = sumDecimals(yearlyImpacts).minus(itemAt(rows, 35).cumulativeNetImpact).abs();

    expect(years.map((year: YearSummary): number => year.months)).toEqual([12, 12, 12]);
    expect(difference.lessThan(decimalFromString("0.000000000000001"))).toBe(true);
  });

  it("keeps a shorter last year", (): void => {
    const inputs: RetentionCaseInputs = tarumaBaseInputs();
    inputs.horizonMonths = 18;
    inputs.squadMonthlyCost = decimalFromString("120000");

    const years: YearSummary[] = summarizeByYear(runRetentionCase(inputs));

    expect(years.map((year: YearSummary): number => year.months)).toEqual([12, 6]);
  });
});
