import { ZERO } from "./decimal.ts";
import type { Decimal } from "./decimal.ts";
import type { PnlMonth } from "./retention-case.ts";

// A year-by-year view of the monthly P&L, for summaries (MCP answers, the
// CFO page). It lives in the model because adding months up is still a
// calculation, and only the model produces numbers (core principle 1).
//
// Flows (revenue, costs, impact) are added up over the year's months.
// Stocks (customers kept, cumulative impact) are read at the year's last month.

export interface YearSummary {
  // 1 for months 1–12, 2 for 13–24, and so on.
  year: number;
  // 12, except for a shorter last year when the horizon isn't a multiple of 12.
  months: number;
  grossRevenue: Decimal;
  netRevenue: Decimal;
  totalCosts: Decimal;
  netImpact: Decimal;
  customersKeptAtYearEnd: Decimal;
  cumulativeNetImpactAtYearEnd: Decimal;
}

export function summarizeByYear(rows: PnlMonth[]): YearSummary[] {
  const years: YearSummary[] = [];
  for (const row of rows) {
    const year: number = Math.ceil(row.month / 12);
    let current: YearSummary | undefined = years[years.length - 1];
    if (current === undefined || current.year !== year) {
      current = emptyYear(year);
      years.push(current);
    }
    current.months = current.months + 1;
    current.grossRevenue = current.grossRevenue.plus(row.grossRevenue);
    current.netRevenue = current.netRevenue.plus(row.netRevenue);
    current.totalCosts = current.totalCosts.plus(row.totalCosts);
    current.netImpact = current.netImpact.plus(row.netImpact);
    current.customersKeptAtYearEnd = row.incrementalCustomers;
    current.cumulativeNetImpactAtYearEnd = row.cumulativeNetImpact;
  }
  return years;
}

function emptyYear(year: number): YearSummary {
  return {
    year: year,
    months: 0,
    grossRevenue: ZERO,
    netRevenue: ZERO,
    totalCosts: ZERO,
    netImpact: ZERO,
    customersKeptAtYearEnd: ZERO,
    cumulativeNetImpactAtYearEnd: ZERO,
  };
}
