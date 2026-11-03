import { describe, expect, it } from "vitest";
import { compareWithActuals } from "./actuals.ts";
import type { ActualEntry, Variance } from "./actuals.ts";
import { decimalFromString } from "./decimal.ts";
import { smallCaseInputs } from "./fixtures/small-case.ts";
import { freezeProjection } from "./freeze.ts";
import type { FrozenProjection } from "./freeze.ts";
import { runRetentionCase } from "./retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "./retention-case.ts";
import { expectDecimal, itemAt } from "./test-helpers.ts";

function frozenSmallCase(): FrozenProjection {
  return freezeProjection("Approved by CFO", "2026-12-15", "base", smallCaseInputs());
}

describe("freezeProjection", (): void => {
  it("keeps the inputs, the outputs and who/when labels", (): void => {
    const frozen: FrozenProjection = frozenSmallCase();

    expect(frozen.label).toBe("Approved by CFO");
    expect(frozen.frozenOn).toBe("2026-12-15");
    expect(frozen.scenario).toBe("base");
    expect(frozen.rows).toEqual(runRetentionCase(smallCaseInputs()));
  });

  it("isn't changed by later edits to the live inputs", (): void => {
    const liveInputs: RetentionCaseInputs = smallCaseInputs();
    const frozen: FrozenProjection = freezeProjection("v1", "2026-12-15", "base", liveInputs);

    liveInputs.squadMonthlyCost = decimalFromString("99999");

    expectDecimal(frozen.inputs.squadMonthlyCost, "10000");
  });

  it("can't be changed at runtime either", (): void => {
    const frozen: FrozenProjection = frozenSmallCase();

    expect(Object.isFrozen(frozen)).toBe(true);
    expect(Object.isFrozen(frozen.rows)).toBe(true);
    expect(Object.isFrozen(itemAt(frozen.rows, 0))).toBe(true);
  });
});

describe("compareWithActuals", (): void => {
  it("compares an actual with the frozen month", (): void => {
    // Projected AI cost in month 2 is 427.5 (see the P&L tests).
    const actuals: ActualEntry[] = [{ month: 2, line: "aiCost", value: decimalFromString("450") }];

    const variance: Variance = itemAt(compareWithActuals(frozenSmallCase(), actuals), 0);

    expectDecimal(variance.projected, "427.5");
    expectDecimal(variance.actual, "450");
    expectDecimal(variance.difference, "22.5");
    // 22.5 ÷ 427.5, to 28 digits (checked in Python).
    expect(variance.differenceShare?.toString()).toBe("0.05263157894736842105263157895");
  });

  it("can't give a share when nothing was projected", (): void => {
    // No AI cost before launch, so month 1 projects zero.
    const actuals: ActualEntry[] = [{ month: 1, line: "aiCost", value: decimalFromString("10") }];

    const variance: Variance = itemAt(compareWithActuals(frozenSmallCase(), actuals), 0);

    expectDecimal(variance.difference, "10");
    expect(variance.differenceShare).toBeNull();
  });

  it("refuses two actuals for the same line and month", (): void => {
    const actuals: ActualEntry[] = [
      { month: 2, line: "aiCost", value: decimalFromString("450") },
      { month: 2, line: "aiCost", value: decimalFromString("460") },
    ];

    expect((): Variance[] => compareWithActuals(frozenSmallCase(), actuals)).toThrow("Two actuals");
  });

  it("refuses a month the projection doesn't cover", (): void => {
    const actuals: ActualEntry[] = [{ month: 4, line: "aiCost", value: decimalFromString("1") }];

    expect((): Variance[] => compareWithActuals(frozenSmallCase(), actuals)).toThrow("Actual's month");
  });

  // This check runs in the type checker, not in Vitest: `npm run typecheck`
  // fails if the marked line ever stops being a type error. The function is
  // only defined, never called.
  it("only accepts a frozen projection, never the live rows", (): void => {
    const liveRows: PnlMonth[] = runRetentionCase(smallCaseInputs());

    function compareLiveRows(): Variance[] {
      // @ts-expect-error: the live case isn't a FrozenProjection (core principle 4).
      return compareWithActuals(liveRows, []);
    }

    expect(typeof compareLiveRows).toBe("function");
  });
});
