import { requireFraction, requireNonNegative, requireWholeNumberBetween } from "./checks.ts";
import { decimalFromInteger, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";

// The retention bridge (F19, retention template) on top of an eroding
// baseline (F13). It answers: how many more customers does the company keep
// each month because of the initiative?
//
// Two worlds, both starting from the same customers at month 0:
// - "without": everyone retains at the baseline rate.
// - "with": a share of customers become feature users and, once the feature
//   is live, retain at the baseline rate plus a gain. Everyone else keeps
//   the baseline rate.
// The incremental customers are the difference between the two worlds.
//
// Simplification (decided 2026-10-29, see engineering/tech_specs/plan.md section 4): only the
// customers active at month 0 are followed. New customers would arrive in
// both worlds alike; leaving them out understates the gain, never inflates it.

export interface RetentionBridgeInputs {
  horizonMonths: number;
  // First month the feature is live. Before it, both worlds are identical.
  launchMonth: number;
  activeCustomersAtStart: Decimal;
  // Share of customers who stay from one month to the next (1 - churn).
  baselineMonthlyRetention: Decimal;
  // Change in the baseline rate each month; negative when competitors erode it.
  baselineRetentionTrendPerMonth: Decimal;
  // Share of customers who will use the feature.
  featureUserShare: Decimal;
  // Extra retention among feature users, e.g. 0.01 for one percentage point.
  // May be negative in a pessimistic scenario.
  retentionGainAmongFeatureUsers: Decimal;
}

// Customer counts are Decimals, not whole numbers: a projection of
// 12,345.6 customers is an expected value, and rounding it each month
// would add an error that grows over the horizon.
export interface CustomerMonth {
  month: number;
  baselineRetention: Decimal;
  customersWithout: Decimal;
  customersWith: Decimal;
  // Zero before launch: the feature doesn't exist yet.
  featureUsers: Decimal;
  incrementalCustomers: Decimal;
}

export const MAX_HORIZON_MONTHS: number = 120;

// F13: the baseline retention rate in a given month (month 1 is the first).
// The trend moves it in a straight line, so month 1 uses the starting rate.
export function baselineRetentionInMonth(
  baselineMonthlyRetention: Decimal,
  trendPerMonth: Decimal,
  month: number,
): Decimal {
  const monthsOfTrend: Decimal = decimalFromInteger(month - 1);
  return baselineMonthlyRetention.plus(trendPerMonth.times(monthsOfTrend));
}

export function projectCustomers(inputs: RetentionBridgeInputs): CustomerMonth[] {
  checkRetentionBridgeInputs(inputs);

  const months: CustomerMonth[] = [];
  let customersWithout: Decimal = inputs.activeCustomersAtStart;
  let featureGroup: Decimal = inputs.activeCustomersAtStart.times(inputs.featureUserShare);
  let otherCustomers: Decimal = inputs.activeCustomersAtStart.minus(featureGroup);

  for (let month: number = 1; month <= inputs.horizonMonths; month++) {
    const baselineRetention: Decimal = baselineRetentionInMonth(
      inputs.baselineMonthlyRetention,
      inputs.baselineRetentionTrendPerMonth,
      month,
    );
    const isLive: boolean = month >= inputs.launchMonth;
    const featureGroupRetention: Decimal = isLive
      ? baselineRetention.plus(inputs.retentionGainAmongFeatureUsers)
      : baselineRetention;

    // Checked every month because the trend can push a valid starting rate
    // out of range later in the horizon.
    requireFraction(`Baseline retention in month ${month}`, baselineRetention);
    requireFraction(`Feature users' retention in month ${month}`, featureGroupRetention);

    customersWithout = customersWithout.times(baselineRetention);
    featureGroup = featureGroup.times(featureGroupRetention);
    otherCustomers = otherCustomers.times(baselineRetention);
    const customersWith: Decimal = featureGroup.plus(otherCustomers);

    months.push({
      month: month,
      baselineRetention: baselineRetention,
      customersWithout: customersWithout,
      customersWith: customersWith,
      featureUsers: isLive ? featureGroup : ZERO,
      incrementalCustomers: customersWith.minus(customersWithout),
    });
  }
  return months;
}

function checkRetentionBridgeInputs(inputs: RetentionBridgeInputs): void {
  requireWholeNumberBetween("Horizon in months", inputs.horizonMonths, 1, MAX_HORIZON_MONTHS);
  requireWholeNumberBetween("Launch month", inputs.launchMonth, 1, inputs.horizonMonths);
  requireNonNegative("Active customers at start", inputs.activeCustomersAtStart);
  requireFraction("Baseline monthly retention", inputs.baselineMonthlyRetention);
  requireFraction("Feature user share", inputs.featureUserShare);
}
