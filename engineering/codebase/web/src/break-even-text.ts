import type { AssumptionView, CaseResults, CaseView } from "../../src/service/case-service.ts";
import type { BreakEvenResult } from "../../src/model/break-even.ts";
import { formatPercent } from "./format.ts";
import type { Language } from "./i18n.ts";
import type { Translate } from "./react-helpers.ts";
import type { Wire } from "./wire.ts";

// The break-even sentence (F14), e.g. "A retention gain of 0.638% among
// feature users pays back by month 24. The base case assumes 1%."
// Shared by the P&L and Defend tabs. The month comes from the run, which
// judges a feature's case against its bar in force (PRD 03, R10).
export function breakEvenText(results: Wire<CaseResults>, view: Wire<CaseView>, t: Translate, language: Language): string {
  const result: Wire<BreakEvenResult> = results.breakEven;
  const target: number = results.targetPaybackMonth;
  if (result.kind === "found") {
    const gainView: Wire<AssumptionView> | undefined = view.assumptions.find(
      (item: Wire<AssumptionView>): boolean => item.assumption.key === "retentionGainAmongFeatureUsers",
    );
    const assumed: string = gainView === undefined ? "?" : formatPercent(gainView.assumption.current.values.base, language);
    return t("pnl.breakEven.found", { gain: formatPercent(result.retentionGain, language), month: target, assumed: assumed });
  }
  if (result.kind === "out-of-reach") {
    return t("pnl.breakEven.out-of-reach", { month: target });
  }
  return t("pnl.breakEven.unprofitable-users");
}
