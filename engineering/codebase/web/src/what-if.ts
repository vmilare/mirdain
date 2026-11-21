import type { AssumptionKey } from "../../src/domain/assumption.ts";
import { inputsFromValues } from "../../src/ledger/case-inputs.ts";
import { findBreakEvenRetentionGain } from "../../src/model/break-even.ts";
import type { BreakEvenResult } from "../../src/model/break-even.ts";
import { decimalFromString, ZERO } from "../../src/model/decimal.ts";
import type { Decimal } from "../../src/model/decimal.ts";
import { findPaybackMonth } from "../../src/model/payback.ts";
import { runRetentionCase } from "../../src/model/retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "../../src/model/retention-case.ts";
import { summarizeByYear } from "../../src/model/summary.ts";
import type { YearSummary } from "../../src/model/summary.ts";
import type { AssumptionView, CaseView } from "../../src/service/case-service.ts";
import type { Wire } from "./wire.ts";

// Live what-if (PRD 05, R5; decision in engineering/tech_specs/
// decisions.md, 2026-11-20): the same tested model the server runs, run here
// in the browser on the case's base values with the PM's dragged values on
// top. Nothing is saved; the numbers are the model's, never the screen's
// (core principle 1).

// The values the PM is exploring, as text, by assumption.
export type Explored = Map<AssumptionKey, string>;

export interface WhatIf {
  paybackMonth: number | null;
  netImpactAtHorizon: Decimal;
  breakEven: BreakEvenResult;
  years: YearSummary[];
}

// Null when the case can't run yet (an assumption is missing).
export function runWhatIf(view: Wire<CaseView>, explored: Explored, targetPaybackMonth: number): WhatIf | null {
  const inputs: RetentionCaseInputs | null = baseInputs(view, explored);
  if (inputs === null) {
    return null;
  }
  const rows: PnlMonth[] = runRetentionCase(inputs);
  const last: PnlMonth | undefined = rows[rows.length - 1];
  return {
    paybackMonth: findPaybackMonth(rows),
    netImpactAtHorizon: last?.cumulativeNetImpact ?? ZERO,
    breakEven: findBreakEvenRetentionGain(inputs, targetPaybackMonth),
    years: summarizeByYear(rows),
  };
}

function baseInputs(view: Wire<CaseView>, explored: Explored): RetentionCaseInputs | null {
  if (view.missing.length > 0) {
    return null;
  }
  function valueOf(key: AssumptionKey): Decimal {
    const dragged: string | undefined = explored.get(key);
    if (dragged !== undefined) {
      return decimalFromString(dragged);
    }
    const found: Wire<AssumptionView> | undefined = view.assumptions.find(
      (item: Wire<AssumptionView>): boolean => item.assumption.key === key,
    );
    if (found === undefined) {
      throw new Error(`Missing assumption: ${key}`);
    }
    return decimalFromString(found.assumption.current.values.base);
  }
  return inputsFromValues(view.initiative, valueOf);
}
