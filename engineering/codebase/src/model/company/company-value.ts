import { monthlyRateFromAnnual } from "../case-value.ts";
import type { ValuationSettings } from "../case-value.ts";
import { decimalFromInteger, decimalFromString, ONE, ZERO } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import type { FinancialMonth } from "./financials.ts";

// What the company is worth on its pro forma (Company › Valuation): the
// same two settings the cases use (PRD 05, R9), applied to the whole
// company. Pure (core principle 1).
//
// - EV/Sales: the multiple × net revenue, on the last twelve actual months
//   (trailing) and on the pro forma's first twelve (forward).
// - DCF: the pro forma's free cash flow (operating + investing), month by
//   month, discounted at the monthly rate that compounds to Finance's
//   annual one; plus a terminal value at the end of the projection, the
//   exit-multiple method: the multiple × the last twelve months' net
//   revenue, discounted from the last month. Using the company's own
//   multiple avoids a perpetual growth rate nobody has set.
// - Equity value: the DCF's enterprise value plus the company's cash
//   (Tarumã has no debt). The customers' funds are theirs, not the
//   company's, so they're left out.

export interface CompanyValue {
  trailingNetRevenue: Decimal;
  trailingValue: Decimal;
  forwardNetRevenue: Decimal;
  forwardValue: Decimal;
  monthlyRate: Decimal;
  presentValueOfCashFlows: Decimal;
  exitNetRevenue: Decimal;
  terminalValue: Decimal;
  presentValueOfTerminal: Decimal;
  enterpriseValue: Decimal;
  cash: Decimal;
  equityValue: Decimal;
}

const TWELVE: number = 12;

export function valueCompany(actuals: FinancialMonth[], projected: FinancialMonth[], settings: ValuationSettings): CompanyValue {
  const monthlyRate: Decimal = monthlyRateFromAnnual(settings.annualDiscountRate);
  const trailingNetRevenue: Decimal = netRevenueOf(actuals.slice(Math.max(0, actuals.length - TWELVE)));
  const forwardNetRevenue: Decimal = netRevenueOf(projected.slice(0, TWELVE));
  const exitNetRevenue: Decimal = netRevenueOf(projected.slice(Math.max(0, projected.length - TWELVE)));
  let presentValueOfCashFlows: Decimal = ZERO;
  for (let index: number = 0; index < projected.length; index++) {
    const month: FinancialMonth | undefined = projected[index];
    const freeCashFlow: Decimal = (month?.company.operatingCashFlow ?? ZERO).plus(month?.company.investingCashFlow ?? ZERO);
    presentValueOfCashFlows = presentValueOfCashFlows.plus(discounted(freeCashFlow, monthlyRate, index + 1));
  }
  const terminalValue: Decimal = exitNetRevenue.times(settings.evSalesMultiple);
  const presentValueOfTerminal: Decimal = discounted(terminalValue, monthlyRate, projected.length);
  const enterpriseValue: Decimal = presentValueOfCashFlows.plus(presentValueOfTerminal);
  const cash: Decimal = actuals[actuals.length - 1]?.company.cashAtMonthEnd ?? ZERO;
  return {
    trailingNetRevenue: trailingNetRevenue,
    trailingValue: trailingNetRevenue.times(settings.evSalesMultiple),
    forwardNetRevenue: forwardNetRevenue,
    forwardValue: forwardNetRevenue.times(settings.evSalesMultiple),
    monthlyRate: monthlyRate,
    presentValueOfCashFlows: presentValueOfCashFlows,
    exitNetRevenue: exitNetRevenue,
    terminalValue: terminalValue,
    presentValueOfTerminal: presentValueOfTerminal,
    enterpriseValue: enterpriseValue,
    cash: cash,
    equityValue: enterpriseValue.plus(cash),
  };
}

// value ÷ (1 + rate)^months.
function discounted(value: Decimal, monthlyRate: Decimal, months: number): Decimal {
  return value.dividedBy(ONE.plus(monthlyRate).pow(months));
}

function netRevenueOf(months: FinancialMonth[]): Decimal {
  let total: Decimal = ZERO;
  for (const month of months) {
    total = total.plus(month.company.netRevenue ?? ZERO);
  }
  return total;
}

// What the features add to the company's value: with them minus without.
export interface ValueAdded {
  enterpriseValue: Decimal;
  forwardValue: Decimal;
}

export function valueAdded(withFeatures: CompanyValue, baseline: CompanyValue): ValueAdded {
  return {
    enterpriseValue: withFeatures.enterpriseValue.minus(baseline.enterpriseValue),
    forwardValue: withFeatures.forwardValue.minus(baseline.forwardValue),
  };
}

// ---------- Sensitivity ----------

// The DCF's enterprise value with the discount rate and the multiple moved
// around Finance's settings: rows are rates, columns multiples.
export interface SensitivityGrid {
  rates: Decimal[];
  multiples: Decimal[];
  // values[row][column].
  values: Decimal[][];
}

// ±5 points of discount rate and ±1× of multiple: a common first look at
// how much the value depends on the two settings.
const RATE_STEP: Decimal = decimalFromString("0.05");
const MULTIPLE_STEP: Decimal = ONE;

export function sensitivityGrid(actuals: FinancialMonth[], projected: FinancialMonth[], settings: ValuationSettings): SensitivityGrid {
  const rates: Decimal[] = [];
  const multiples: Decimal[] = [];
  for (const offset of [-1, 0, 1]) {
    const rate: Decimal = settings.annualDiscountRate.plus(RATE_STEP.times(decimalFromInteger(offset)));
    if (rate.greaterThan(ZERO)) {
      rates.push(rate);
    }
    const multiple: Decimal = settings.evSalesMultiple.plus(MULTIPLE_STEP.times(decimalFromInteger(offset)));
    if (multiple.greaterThan(ZERO)) {
      multiples.push(multiple);
    }
  }
  const values: Decimal[][] = [];
  for (const rate of rates) {
    const row: Decimal[] = [];
    for (const multiple of multiples) {
      row.push(valueCompany(actuals, projected, { annualDiscountRate: rate, evSalesMultiple: multiple }).enterpriseValue);
    }
    values.push(row);
  }
  return { rates: rates, multiples: multiples, values: values };
}
