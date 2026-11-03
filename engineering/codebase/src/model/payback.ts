import { ZERO } from "./decimal.ts";
import type { PnlMonth } from "./retention-case.ts";

// The payback month: the first month in which the cumulative net impact is
// zero or more, meaning everything spent so far has been earned back.
// Returns null when that never happens within the horizon. null is a real
// answer here ("doesn't pay back"), not a missing value.
export function findPaybackMonth(rows: PnlMonth[]): number | null {
  for (const row of rows) {
    if (row.cumulativeNetImpact.greaterThanOrEqualTo(ZERO)) {
      return row.month;
    }
  }
  return null;
}
