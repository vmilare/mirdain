import type { JSX } from "react";
import type { AssumptionFlag } from "../../../src/ledger/confidence.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import type { YearSummary } from "../../../src/model/summary.ts";
import type { AssumptionView, CaseResults, CaseView } from "../../../src/service/case-service.ts";
import { excelUrl, fetchResults } from "../api.ts";
import { breakEvenText } from "../break-even-text.ts";
import { flagSentence } from "../flag-text.ts";
import { formatCount, formatMoney, formatValue } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text, Translate } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

export interface DefendTabProps {
  initiativeId: string;
  view: Wire<CaseView>;
  refreshKey: number;
}

// Getting ready for the CFO (F3, F14): the three scenarios side by side,
// what has to be true (break-even), and the assumptions the CFO will attack.
export function DefendTab(props: DefendTabProps): JSX.Element {
  const { t, language }: Text = useText();
  const results: Loaded<Wire<CaseResults>> = useLoader(
    (): Promise<Wire<CaseResults>> => fetchResults(props.initiativeId),
    `${props.initiativeId}:${props.refreshKey}`,
  );

  if (props.view.missing.length > 0) {
    return <p className="warning">{t("case.missing", { count: props.view.missing.length })}</p>;
  }
  if (results.error !== null) {
    return <p className="error">{t("app.error", { message: results.error })}</p>;
  }
  if (results.data === null) {
    return <p>{t("app.loading")}</p>;
  }

  return (
    <div>
      <div className="excel-bar small">
        <a href={excelUrl(props.initiativeId, "export", language)}>{t("defend.export")}</a>
      </div>

      <h2>{t("defend.breakEvenTitle")}</h2>
      <p className="summary big">{breakEvenText(results.data.breakEven, props.view, t, language)}</p>

      <h2>{t("defend.compare")}</h2>
      <ScenarioTable results={results.data} horizon={props.view.initiative.horizonMonths} />

      <h2>{t("defend.weakest")}</h2>
      <p className="muted small">{t("defend.weakestHint")}</p>
      <WeakestAssumptions view={props.view} t={t} language={language} />
    </div>
  );
}

interface ScenarioTableProps {
  results: Wire<CaseResults>;
  horizon: number;
}

function ScenarioTable(props: ScenarioTableProps): JSX.Element {
  const { t, language }: Text = useText();
  const base: Wire<YearSummary>[] = props.results.scenarios.base.years;

  function paybackText(name: ScenarioName): string {
    const month: number | null = props.results.scenarios[name].paybackMonth;
    return month === null ? t("defend.never") : String(month);
  }

  function cellsFor(read: (name: ScenarioName) => string): JSX.Element[] {
    return SCENARIO_NAMES.map((name: ScenarioName): JSX.Element => <td key={name}>{read(name)}</td>);
  }

  function yearValue(name: ScenarioName, index: number, pick: (year: Wire<YearSummary>) => string): string {
    const year: Wire<YearSummary> | undefined = props.results.scenarios[name].years[index];
    return year === undefined ? "—" : pick(year);
  }

  return (
    <div className="table-scroll">
      <table className="pnl">
        <thead>
          <tr>
            <th className="sticky">{t("defend.metric")}</th>
            {SCENARIO_NAMES.map((name: ScenarioName): JSX.Element => <th key={name}>{t(`scenario.${name}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr className="total">
            <th className="sticky">{t("defend.payback")}</th>
            {cellsFor(paybackText)}
          </tr>
          {base.map((year: Wire<YearSummary>, index: number): JSX.Element[] => [
            <tr key={`impact-${year.year}`}>
              <th className="sticky">{t("defend.yearImpact", { year: year.year })}</th>
              {cellsFor((name: ScenarioName): string =>
                yearValue(name, index, (item: Wire<YearSummary>): string => formatMoney(item.netImpact, language, 0)),
              )}
            </tr>,
            <tr key={`kept-${year.year}`}>
              <th className="sticky">{t("defend.yearKept", { year: year.year })}</th>
              {cellsFor((name: ScenarioName): string =>
                yearValue(name, index, (item: Wire<YearSummary>): string => formatCount(item.customersKeptAtYearEnd, language, 0)),
              )}
            </tr>,
          ])}
          <tr className="total">
            <th className="sticky">{t("defend.cumulative", { month: props.horizon })}</th>
            {cellsFor((name: ScenarioName): string =>
              yearValue(name, base.length - 1, (item: Wire<YearSummary>): string =>
                formatMoney(item.cumulativeNetImpactAtYearEnd, language, 0),
              ),
            )}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

interface WeakestAssumptionsProps {
  view: Wire<CaseView>;
  t: Translate;
  language: Language;
}

// Effects first (the CFO's favorite target), then other warnings, then low
// confidence without warnings.
function WeakestAssumptions(props: WeakestAssumptionsProps): JSX.Element {
  const weak: Wire<AssumptionView>[] = [];
  for (const item of props.view.assumptions) {
    if (hasEffectFlag(item)) {
      weak.push(item);
    }
  }
  for (const item of props.view.assumptions) {
    if (!hasEffectFlag(item) && (item.flags.length > 0 || item.assumption.current.confidence === "low")) {
      weak.push(item);
    }
  }
  if (weak.length === 0) {
    return <p className="muted">{props.t("defend.noneWeak")}</p>;
  }
  return (
    <ul className="weakest">
      {weak.map(
        (item: Wire<AssumptionView>): JSX.Element => (
          <li key={item.assumption.key}>
            <strong>{props.t(`assumption.label.${item.assumption.key}`)}</strong>:{" "}
            {formatValue(item.assumption.current.values.base, item.assumption.unit, props.language)}{" "}
            <span className={`chip confidence-${item.assumption.current.confidence}`}>
              {props.t(`confidence.${item.assumption.current.confidence}`)}
            </span>
            <ul className="small muted">
              {item.flags.map(
                (flag: Wire<AssumptionFlag>): JSX.Element => (
                  <li key={flag.kind}>{flagSentence(flag, props.t)}</li>
                ),
              )}
            </ul>
          </li>
        ),
      )}
    </ul>
  );
}

function hasEffectFlag(item: Wire<AssumptionView>): boolean {
  return item.flags.some((flag: Wire<AssumptionFlag>): boolean => flag.kind === "effect-without-controlled-test");
}
