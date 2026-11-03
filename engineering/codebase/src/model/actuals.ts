import { ModelInputError, requireWholeNumberBetween } from "./checks.ts";
import type { Decimal } from "./decimal.ts";
import type { FrozenProjection } from "./freeze.ts";
import type { PnlLine, PnlMonth } from "./retention-case.ts";

// F5: projected vs actual ("orçado x realizado"), month by month, against a
// frozen projection. The parameter type is FrozenProjection, so passing the
// live rows from runRetentionCase is a type error (core principle 4).

export interface ActualEntry {
  month: number;
  line: PnlLine;
  value: Decimal;
}

export interface Variance {
  month: number;
  line: PnlLine;
  projected: Decimal;
  actual: Decimal;
  // actual − projected: positive means more than projected.
  difference: Decimal;
  // difference ÷ projected; null when nothing was projected (can't divide).
  differenceShare: Decimal | null;
}

export function compareWithActuals(frozen: FrozenProjection, actuals: ActualEntry[]): Variance[] {
  checkNoDuplicates(actuals);

  const variances: Variance[] = [];
  for (const entry of actuals) {
    requireWholeNumberBetween("Actual's month", entry.month, 1, frozen.rows.length);
    const row: Readonly<PnlMonth> | undefined = frozen.rows[entry.month - 1];
    if (row === undefined) {
      throw new Error(`No projected month ${entry.month}`);
    }

    const projected: Decimal = row[entry.line];
    const difference: Decimal = entry.value.minus(projected);
    variances.push({
      month: entry.month,
      line: entry.line,
      projected: projected,
      actual: entry.value,
      difference: difference,
      differenceShare: projected.isZero() ? null : difference.dividedBy(projected),
    });
  }
  return variances;
}

// Two values for the same line in the same month would make the comparison
// ambiguous; corrections replace an entry, they don't add a second one.
function checkNoDuplicates(actuals: ActualEntry[]): void {
  const seen: Set<string> = new Set<string>();
  for (const entry of actuals) {
    const key: string = `${entry.month}:${entry.line}`;
    if (seen.has(key)) {
      throw new ModelInputError(`Two actuals for ${entry.line} in month ${entry.month}`);
    }
    seen.add(key);
  }
}
