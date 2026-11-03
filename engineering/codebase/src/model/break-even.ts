import { requireWholeNumberBetween } from "./checks.ts";
import { decimalFromString, ONE, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import { findPaybackMonth } from "./payback.ts";
import { baselineRetentionInMonth } from "./retention-bridge.ts";
import { monthlyCostPerFeatureUser, monthlyRevenuePerCustomer, runRetentionCase } from "./retention-case.ts";
import type { RetentionCaseInputs } from "./retention-case.ts";

// F14, break-even only: the smallest retention gain among feature users that
// pays the initiative back by a target month. It turns "is a 1-point gain
// right?" into the question the CFO can actually discuss: "is X points
// plausible?".
//
// Found by bisection: try the middle of a range, keep the half that holds
// the answer, repeat. A fixed number of steps keeps it deterministic
// (core principle 1): the same inputs always give the same digits.

export const BISECTION_STEPS: number = 50;

export interface BreakEvenFound {
  kind: "found";
  // Pays back by the target month. Any smaller gain (beyond the search's
  // precision, far below 0.0000001 points) doesn't.
  retentionGain: Decimal;
}

// Each retained feature user costs more (AI, fraud) than they bring in after
// taxes, so a bigger gain only makes the result worse.
export interface BreakEvenUnprofitableUsers {
  kind: "unprofitable-users";
}

// Even the largest possible gain (feature users never leave) doesn't pay
// back by the target month.
export interface BreakEvenOutOfReach {
  kind: "out-of-reach";
}

export type BreakEvenResult = BreakEvenFound | BreakEvenUnprofitableUsers | BreakEvenOutOfReach;

export function findBreakEvenRetentionGain(
  inputs: RetentionCaseInputs,
  targetPaybackMonth: number,
): BreakEvenResult {
  requireWholeNumberBetween("Target payback month", targetPaybackMonth, 1, inputs.horizonMonths);

  if (!retainedUserMarginIsPositive(inputs)) {
    return { kind: "unprofitable-users" };
  }

  let tooLow: Decimal = ZERO;
  let enough: Decimal = largestPossibleGain(inputs);

  if (!paysBackInTime(inputs, enough, targetPaybackMonth)) {
    return { kind: "out-of-reach" };
  }
  if (paysBackInTime(inputs, tooLow, targetPaybackMonth)) {
    return { kind: "found", retentionGain: ZERO };
  }

  const two: Decimal = decimalFromString("2");
  for (let step: number = 0; step < BISECTION_STEPS; step++) {
    const middle: Decimal = tooLow.plus(enough).dividedBy(two);
    if (paysBackInTime(inputs, middle, targetPaybackMonth)) {
      enough = middle;
    } else {
      tooLow = middle;
    }
  }
  return { kind: "found", retentionGain: enough };
}

// Why bisection works: a bigger gain means more retained customers. If each
// one adds more than the extra AI and fraud cost of keeping them as feature
// users, the cumulative result only grows with the gain, so "pays back in
// time" flips from no to yes exactly once.
function retainedUserMarginIsPositive(inputs: RetentionCaseInputs): boolean {
  const revenueAfterTaxes: Decimal = monthlyRevenuePerCustomer(inputs).times(ONE.minus(inputs.revenueTaxRate));
  return revenueAfterTaxes.greaterThan(monthlyCostPerFeatureUser(inputs));
}

// The gain that brings feature users' retention to 100% in the month where
// the baseline is highest. Any bigger gain is an invalid input.
function largestPossibleGain(inputs: RetentionCaseInputs): Decimal {
  const firstMonth: Decimal = baselineRetentionInMonth(
    inputs.baselineMonthlyRetention,
    inputs.baselineRetentionTrendPerMonth,
    inputs.launchMonth,
  );
  const lastMonth: Decimal = baselineRetentionInMonth(
    inputs.baselineMonthlyRetention,
    inputs.baselineRetentionTrendPerMonth,
    inputs.horizonMonths,
  );
  const highestBaseline: Decimal = firstMonth.greaterThan(lastMonth) ? firstMonth : lastMonth;
  return ONE.minus(highestBaseline);
}

function paysBackInTime(inputs: RetentionCaseInputs, gain: Decimal, targetPaybackMonth: number): boolean {
  const trial: RetentionCaseInputs = { ...inputs, retentionGainAmongFeatureUsers: gain };
  const paybackMonth: number | null = findPaybackMonth(runRetentionCase(trial));
  return paybackMonth !== null && paybackMonth <= targetPaybackMonth;
}
