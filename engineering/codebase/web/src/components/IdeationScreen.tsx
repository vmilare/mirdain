import { useMemo, useState } from "react";
import type { JSX } from "react";
import type { AssumptionKey } from "../../../src/domain/assumption.ts";
import type { LeverId } from "../../../src/domain/levers.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { AnalystCard } from "../../../src/service/card-service.ts";
import type { AssumptionView, CaseResults, CaseView, ScenarioOutcome } from "../../../src/service/case-service.ts";
import type { LeverMap } from "../../../src/service/lever-map-service.ts";
import { PRODUCT_HORIZON_MONTHS } from "../../../src/model/engine/standard-product-tree.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import type { YearSummary } from "../../../src/model/summary.ts";
import { fetchCards, fetchCase, fetchLeverMap, fetchResults } from "../api.ts";
import { formatDate, formatMoneyCompact, formatPercent, formatValue } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text, Translate } from "../react-helpers.ts";
import { runWhatIf } from "../what-if.ts";
import type { Explored, WhatIf } from "../what-if.ts";
import type { Wire } from "../wire.ts";
import { AnalystPanel } from "./AnalystPanel.tsx";
import { FeatureBet } from "./FeatureBet.tsx";

// Value ideation (PRD 05): the feature's bet on the left, with the result
// strip always in view and the three scenarios below; the analyst's cards on
// the right. Dragging reruns the model in the browser (what-if.ts); every
// number shown is the model's.

export interface IdeationScreenProps {
  featureId: string;
  initiativeId: string;
  user: Wire<User>;
  // Something was decided or kept: the journey checks again.
  onChanged: () => void;
}

export function IdeationScreen(props: IdeationScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const [explored, setExplored]: State<Explored> = useState<Explored>(new Map());
  const key: string = `${props.featureId}:${round}`;
  const caseView: Loaded<Wire<CaseView>> = useLoader((): Promise<Wire<CaseView>> => fetchCase(props.initiativeId), `case:${key}`);
  const results: Loaded<Wire<CaseResults>> = useLoader((): Promise<Wire<CaseResults>> => fetchResults(props.initiativeId), `results:${key}`);
  const cards: Loaded<Wire<AnalystCard[]>> = useLoader((): Promise<Wire<AnalystCard[]>> => fetchCards(props.featureId), `cards:${key}`);
  const levers: Loaded<Wire<LeverMap>> = useLoader((): Promise<Wire<LeverMap>> => fetchLeverMap(props.featureId, PRODUCT_HORIZON_MONTHS), `ideation-levers:${props.featureId}`);
  const target: number = results.data?.targetPaybackMonth ?? 12;

  // useMemo keeps the last result and reruns the model only when the case,
  // the explored values or the bar change, not on every render (a card
  // opening, a reason typed). The model is fast, but a slider fires dozens
  // of times a second.
  const live: WhatIf | null = useMemo((): WhatIf | null => {
    if (caseView.data === null) {
      return null;
    }
    return runWhatIf(caseView.data, explored, target);
  }, [caseView.data, explored, target]);

  function changed(): void {
    setExplored(new Map());
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  // A new Map each time: React compares state by identity, so changing the
  // old Map in place wouldn't redraw anything.
  function explore(assumption: AssumptionKey, value: string | null): void {
    const next: Explored = new Map(explored);
    if (value === null) {
      next.delete(assumption);
    } else {
      next.set(assumption, value);
    }
    setExplored(next);
  }

  if (caseView.error !== null) {
    return <p className="error">{t("app.error", { message: caseView.error })}</p>;
  }
  if (caseView.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  return (
    <div className="ideation">
      <div className="ideation-case stack">
        <ResultStrip live={live} target={target} horizon={caseView.data.initiative.horizonMonths} exploring={explored.size > 0} onReset={(): void => setExplored(new Map())} />
        <p className="notice small">{t("ideation.template")}</p>
        <FeatureBet view={caseView.data} explored={explored} linked={linkedLevers(levers.data)} onExplore={explore} onKept={changed} />
        {results.data !== null && <ScenariosTable results={results.data} horizon={caseView.data.initiative.horizonMonths} />}
        {live !== null && <YearsTable years={live.years} />}
        <BusinessNumbers view={caseView.data} />
      </div>
      <AnalystPanel cards={cards.data ?? []} userName={props.user.name} onDecided={changed} />
    </div>
  );
}

function linkedLevers(map: Wire<LeverMap> | null): LeverId[] {
  const linked: LeverId[] = [];
  for (const item of map?.ranked ?? []) {
    if (item.link !== null) {
      linked.push(item.lever.id);
    }
  }
  return linked;
}

// ---- The result strip (R1, R10) ----

interface ResultStripProps {
  live: WhatIf | null;
  target: number;
  horizon: number;
  exploring: boolean;
  onReset: () => void;
}

// Always in view (position: sticky): net impact, payback against the bar,
// and the break-even retention gain, for the base scenario as explored.
function ResultStrip(props: ResultStripProps): JSX.Element | null {
  const { t, language }: Text = useText();
  if (props.live === null) {
    return null;
  }
  return (
    <section className={`result-strip${props.exploring ? " is-exploring" : ""}`} aria-live="polite">
      <div className="strip-item">
        <span className="eyebrow">{t("ideation.strip.netImpact", { months: props.horizon })}</span>
        <strong className="num">{formatMoneyCompact(props.live.netImpactAtHorizon.toString(), language)}</strong>
      </div>
      <div className="strip-item">
        <span className="eyebrow">{t("ideation.strip.payback")}</span>
        <strong>{paybackText(props.live.paybackMonth, props.horizon, t)}</strong>
        <span className="small">{barText(props.live.paybackMonth, props.target, t)}</span>
      </div>
      <div className="strip-item">
        <span className="eyebrow">{t("ideation.strip.breakEven")}</span>
        <span className="small">{breakEvenText(props.live, props.target, t, language)}</span>
      </div>
      {props.exploring && (
        <div className="strip-item strip-exploring">
          <span className="small">{t("ideation.strip.exploring")}</span>
          <button type="button" className="ghost" onClick={props.onReset}>
            {t("ideation.strip.reset")}
          </button>
        </div>
      )}
    </section>
  );
}

function paybackText(month: number | null, horizon: number, t: Translate): string {
  return month === null ? t("ideation.strip.noPayback", { months: horizon }) : t("ideation.strip.paybackMonth", { month: month });
}

// Written, not only coloured (appearance rule 4).
function barText(month: number | null, target: number, t: Translate): string {
  const bar: string = t("ideation.strip.bar", { month: target });
  if (month === null) {
    return `${bar} · ${t("ideation.strip.missesNever")}`;
  }
  if (month <= target) {
    return `${bar} · ${t("ideation.strip.meets")}`;
  }
  return `${bar} · ${t("ideation.strip.misses", { count: month - target })}`;
}

function breakEvenText(live: WhatIf, target: number, t: Translate, language: Language): string {
  switch (live.breakEven.kind) {
    case "found":
      return t("ideation.strip.breakEvenGain", { points: formatPercent(live.breakEven.retentionGain.toString(), language), month: target });
    case "unprofitable-users":
      return t("ideation.strip.breakEvenUnprofitable");
    case "out-of-reach":
      return t("ideation.strip.breakEvenOutOfReach", { month: target });
  }
}

// ---- The three scenarios (R9) ----

interface ScenariosTableProps {
  results: Wire<CaseResults>;
  horizon: number;
}

function ScenariosTable(props: ScenariosTableProps): JSX.Element {
  const { t, language }: Text = useText();
  const valuation: Wire<CaseResults>["valuation"] = props.results.valuation;
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("ideation.scenarios.title")}</h2>
        <p className="small muted">{t("ideation.scenarios.sub")}</p>
      </div>
      <div className="table-scroll">
        <table className="scenarios-table">
          <thead>
            <tr>
              <th scope="col" />
              {SCENARIO_NAMES.map(
                (name: ScenarioName): JSX.Element => (
                  <th key={name} scope="col" className="num">
                    {t(`scenario.${name}`)}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            <ScenarioRow label={t("ideation.scenarios.payback")} results={props.results} cell={(outcome: Wire<ScenarioOutcome>): string => paybackText(outcome.paybackMonth, props.horizon, t)} />
            <ScenarioRow
              label={t("ideation.scenarios.netImpact", { months: props.horizon })}
              results={props.results}
              cell={(outcome: Wire<ScenarioOutcome>): string => formatMoneyCompact(outcome.netImpactAtHorizon, language)}
            />
            {valuation !== null && (
              <>
                <ScenarioRow label={t("ideation.scenarios.dcf")} results={props.results} cell={(outcome: Wire<ScenarioOutcome>): string => formatMoneyCompact(outcome.value?.presentValue ?? "0", language)} />
                <ScenarioRow label={t("ideation.scenarios.evSales")} results={props.results} cell={(outcome: Wire<ScenarioOutcome>): string => formatMoneyCompact(outcome.value?.evSalesValue ?? "0", language)} />
              </>
            )}
          </tbody>
        </table>
      </div>
      <p className="small muted">
        {valuation === null
          ? t("ideation.scenarios.noValuation")
          : t("ideation.scenarios.valuation", {
              rate: formatPercent(valuation.annualDiscountRate, language),
              multiple: valuation.evSalesMultiple,
              name: valuation.setBy,
              date: formatDate(valuation.setOn, language),
              source: valuation.source,
            })}
      </p>
    </section>
  );
}

interface ScenarioRowProps {
  label: string;
  results: Wire<CaseResults>;
  cell: (outcome: Wire<ScenarioOutcome>) => string;
}

function ScenarioRow(props: ScenarioRowProps): JSX.Element {
  return (
    <tr>
      <th scope="row">{props.label}</th>
      {SCENARIO_NAMES.map(
        (name: ScenarioName): JSX.Element => (
          <td key={name} className="num">
            {props.cell(props.results.scenarios[name])}
          </td>
        ),
      )}
    </tr>
  );
}

// ---- The P&L by year, live ----

interface YearsTableProps {
  years: YearSummary[];
}

function YearsTable(props: YearsTableProps): JSX.Element {
  const { t, language }: Text = useText();
  const lines: (keyof Pick<YearSummary, "grossRevenue" | "netRevenue" | "totalCosts" | "netImpact" | "cumulativeNetImpactAtYearEnd">)[] = [
    "grossRevenue",
    "netRevenue",
    "totalCosts",
    "netImpact",
    "cumulativeNetImpactAtYearEnd",
  ];
  const labels: Record<(typeof lines)[number], string> = {
    grossRevenue: t("ideation.years.grossRevenue"),
    netRevenue: t("ideation.years.netRevenue"),
    totalCosts: t("ideation.years.totalCosts"),
    netImpact: t("ideation.years.netImpact"),
    cumulativeNetImpactAtYearEnd: t("ideation.years.cumulative"),
  };
  return (
    <section className="panel stack-tight">
      <h2>{t("ideation.years.title")}</h2>
      <div className="table-scroll">
        <table className="scenarios-table">
          <thead>
            <tr>
              <th scope="col" />
              {props.years.map(
                (year: YearSummary): JSX.Element => (
                  <th key={year.year} scope="col" className="num">
                    {t("ideation.years.year", { year: year.year })}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {lines.map(
              (line: (typeof lines)[number]): JSX.Element => (
                <tr key={line}>
                  <th scope="row">{labels[line]}</th>
                  {props.years.map(
                    (year: YearSummary): JSX.Element => (
                      <td key={year.year} className="num">
                        {formatMoneyCompact(year[line].toString(), language)}
                      </td>
                    ),
                  )}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---- The business, read-only (one source for every number) ----

interface BusinessNumbersProps {
  view: Wire<CaseView>;
}

function BusinessNumbers(props: BusinessNumbersProps): JSX.Element {
  const { t, language }: Text = useText();
  const items: Wire<AssumptionView>[] = props.view.assumptions.filter((item: Wire<AssumptionView>): boolean => item.origin.kind === "lever-map");
  return (
    <details className="panel">
      <summary>
        <strong>{t("ideation.business.title")}</strong>
      </summary>
      <p className="small muted">{t("ideation.business.sub")}</p>
      <dl className="dl small business-numbers">
        {items.map(
          (item: Wire<AssumptionView>): JSX.Element => (
            <div key={item.assumption.key}>
              <dt>{t(`assumption.label.${item.assumption.key}`)}</dt>
              <dd className="num">
                {formatValue(item.assumption.current.values.base, item.assumption.unit, language)}
                <span className="muted"> · {item.assumption.current.reason}</span>
              </dd>
            </div>
          ),
        )}
      </dl>
    </details>
  );
}
