import { ModelInputError, requireFraction, requireNonNegative, requireWholeNumberBetween } from "./checks.ts";
import { decimalFromString, ONE, ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";

// A product's metrics from one month of its figures (PRD 01, section 7, and
// decision log 2026-11-18). Pure, like all model code (core principle 1):
// Decimal in, Decimal out, no storage, no date. Each function is one
// formula, so a card can show exactly what it computed.

// The standard LTV settings until Finance signs its own in company setup
// (PRD 02): the company's cost of capital, 1.2% a month, over 36 months.
export const STANDARD_DISCOUNT_RATE: Decimal = decimalFromString("0.012");
export const STANDARD_LTV_HORIZON_MONTHS: number = 36;

const TWO: Decimal = decimalFromString("2");

// The month's average base: halfway between the start (last month's end)
// and the end. Per-user figures divide by it, because revenue and costs
// accrue over the whole month, not only at its end.
export function averageActiveUsers(activeAtStart: Decimal, activeAtEnd: Decimal): Decimal {
  requireNonNegative("active users at the start of the month", activeAtStart);
  requireNonNegative("active users at the end of the month", activeAtEnd);
  return activeAtStart.plus(activeAtEnd).dividedBy(TWO);
}

export function revenuePerActiveUser(revenue: Decimal, averageActive: Decimal): Decimal {
  return perUser("revenue", revenue, averageActive);
}

// Revenue minus the cost to serve, per average active user. Revenue taxes
// aren't an input yet; company setup (PRD 02) brings the P&L lines.
export function marginPerActiveUser(revenue: Decimal, costToServe: Decimal, averageActive: Decimal): Decimal {
  requireNonNegative("cost to serve", costToServe);
  return perUser("revenue minus cost to serve", revenue.minus(costToServe), averageActive);
}

// 1 − churned ÷ active at the start of the month.
export function monthlyRetention(churned: Decimal, activeAtStart: Decimal): Decimal {
  requireNonNegative("churned users", churned);
  if (!activeAtStart.greaterThan(ZERO)) {
    throw new ModelInputError("Retention needs active users at the start of the month");
  }
  const retention: Decimal = ONE.minus(churned.dividedBy(activeAtStart));
  requireFraction("monthly retention", retention);
  return retention;
}

// Predicted lifetime value (PRD 01, section 7): the sum, over H months, of
// this month's margin per user, times the share still active, discounted.
//
//   LTV = sum for t = 0 .. H−1 of  margin × retention^t ÷ (1 + d)^t
//
// A plain loop over the months, so it reads like the formula. Margin, not
// revenue; a horizon, not "forever"; discounted. The shortcut "revenue per
// user ÷ churn" ignores all three and overstates LTV several times.
export function predictedLtv(margin: Decimal, retention: Decimal, discountRate: Decimal, horizonMonths: number): Decimal {
  requireFraction("monthly retention", retention);
  requireNonNegative("monthly discount rate", discountRate);
  requireWholeNumberBetween("LTV horizon in months", horizonMonths, 1, 120);
  const kept: Decimal = retention.dividedBy(ONE.plus(discountRate));
  let total: Decimal = ZERO;
  let factor: Decimal = ONE;
  for (let month: number = 0; month < horizonMonths; month += 1) {
    total = total.plus(margin.times(factor));
    factor = factor.times(kept);
  }
  return total;
}

// What it costs to win one new user: acquisition spend ÷ new users.
export function customerAcquisitionCost(acquisitionSpend: Decimal, newUsers: Decimal): Decimal {
  requireNonNegative("acquisition spend", acquisitionSpend);
  if (!newUsers.greaterThan(ZERO)) {
    throw new ModelInputError("CAC needs at least one new user in the month");
  }
  return acquisitionSpend.dividedBy(newUsers);
}

function perUser(what: string, amount: Decimal, averageActive: Decimal): Decimal {
  if (!averageActive.greaterThan(ZERO)) {
    throw new ModelInputError(`${what} per user needs active users in the month`);
  }
  return amount.dividedBy(averageActive);
}
