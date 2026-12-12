import type { JSX } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipValueType } from "recharts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { CompanyValue, SensitivityGrid } from "../../../src/model/company/company-value.ts";
import type { CompanyValueView } from "../../../src/service/company-financials-service.ts";
import { fetchCompanyValue, selectionsText } from "../api.ts";
import { formatCount, formatMoneyCompact, formatPercent } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { NoStatements } from "./CompanyStatements.tsx";
import type { ProjectionPanelProps } from "./CompanyProForma.tsx";
import { FeatureSwitches } from "./FeatureSwitches.tsx";
import { ValuationSettings } from "./ValuationSettings.tsx";

// Company › Company projections › Valuation (decision log 2026-12-03): what
// the company is worth on its pro forma, with the Head of Product's two
// settings (discount rate, EV/Sales multiple), with and without the
// features switched on. A DCF with an exit multiple beside EV/Sales on
// trailing and forward revenue, and how the DCF moves with the two
// settings. Every number is the model's (src/model/company/company-value.ts).

export function ValuationPanel(props: ProjectionPanelProps & { user: Wire<User> }): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<CompanyValueView>> = useLoader(
    (): Promise<Wire<CompanyValueView>> => fetchCompanyValue(props.selections),
    `company-value-${selectionsText(props.selections)}`,
  );
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  const view: Wire<CompanyValueView> | null = loaded.data;
  return (
    <div className="stack">
      <p className="muted">{t("valuation.sub")}</p>
      {view === null && <p className="muted">{t("app.loading")}</p>}
      {view !== null && view.source === null && <NoStatements navigate={props.navigate} />}
      {view !== null && view.source !== null && (
        <>
          <FeatureSwitches features={view.features} selections={props.selections} onChange={props.onSelectionsChange} navigate={props.navigate} />
          {view.baseline === null || view.withFeatures === null ? <p className="panel muted">{t("valuation.noSettings")}</p> : <Values view={view} baseline={view.baseline} withFeatures={view.withFeatures} />}
        </>
      )}
      <ValuationSettings user={props.user} onSaved={loaded.reload} />
    </div>
  );
}

function Values(props: { view: Wire<CompanyValueView>; baseline: Wire<CompanyValue>; withFeatures: Wire<CompanyValue> }): JSX.Element {
  const { t, language }: Text = useText();
  const anyFeature: boolean = props.view.applied.length > 0;
  const shown: Wire<CompanyValue> = anyFeature ? props.withFeatures : props.baseline;
  return (
    <>
      <section className="panel stack-tight">
        <h2>{t("valuation.summary.title")}</h2>
        <div className="kpis">
          <div className="kpi">
            <span className="name">{t("valuation.summary.enterprise")}</span>
            <span className="v">{formatMoneyCompact(shown.enterpriseValue, language)}</span>
            <span className="small muted">{anyFeature ? t("valuation.summary.withFeatures") : t("valuation.summary.withoutFeatures")}</span>
          </div>
          {anyFeature && props.view.added !== null && (
            <div className="kpi">
              <span className="name">{t("valuation.summary.added")}</span>
              <span className="v">{formatMoneyCompact(props.view.added.enterpriseValue, language)}</span>
              <span className="small muted">{t("valuation.summary.addedNote", { value: formatMoneyCompact(props.baseline.enterpriseValue, language) })}</span>
            </div>
          )}
          <div className="kpi">
            <span className="name">{t("valuation.summary.equity")}</span>
            <span className="v">{formatMoneyCompact(shown.equityValue, language)}</span>
            <span className="small muted">{t("valuation.summary.equityNote", { cash: formatMoneyCompact(shown.cash, language) })}</span>
          </div>
          <div className="kpi">
            <span className="name">{t("valuation.summary.trailing")}</span>
            <span className="v">{formatMoneyCompact(shown.trailingValue, language)}</span>
            <span className="small muted">{t("valuation.summary.trailingNote", { revenue: formatMoneyCompact(shown.trailingNetRevenue, language) })}</span>
          </div>
        </div>
        <MethodsChart baseline={props.baseline} withFeatures={anyFeature ? props.withFeatures : null} />
      </section>
      <DcfTable baseline={props.baseline} withFeatures={anyFeature ? props.withFeatures : null} months={props.view.horizonMonths} />
      {props.view.sensitivity !== null && <Sensitivity grid={props.view.sensitivity} />}
    </>
  );
}

interface MethodPoint {
  method: string;
  without: number;
  with: number | null;
}

// The methods side by side; numbers here only size the bars, the values
// shown come from the model's decimals.
function MethodsChart(props: { baseline: Wire<CompanyValue>; withFeatures: Wire<CompanyValue> | null }): JSX.Element {
  const { t, language }: Text = useText();
  const rows: { label: string; read: (value: Wire<CompanyValue>) => string }[] = [
    { label: t("valuation.methods.dcf"), read: (value: Wire<CompanyValue>): string => value.enterpriseValue },
    { label: t("valuation.methods.trailing"), read: (value: Wire<CompanyValue>): string => value.trailingValue },
    { label: t("valuation.methods.forward"), read: (value: Wire<CompanyValue>): string => value.forwardValue },
  ];
  const points: MethodPoint[] = [];
  for (const row of rows) {
    points.push({ method: row.label, without: Number(row.read(props.baseline)), with: props.withFeatures === null ? null : Number(row.read(props.withFeatures)) });
  }
  return (
    <div className="runway-chart">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={points} layout="vertical" margin={{ top: 8, right: 24, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--line)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted)" }} tickFormatter={(value: number): string => formatMoneyCompact(String(value), language)} />
          <YAxis type="category" dataKey="method" width={190} tick={{ fontSize: 12, fill: "var(--ink)" }} />
          <Tooltip formatter={(value: TooltipValueType | undefined): string => formatMoneyCompact(String(value ?? ""), language)} />
          <Legend />
          <Bar dataKey="without" name={t("valuation.summary.withoutFeatures")} fill="var(--muted)" isAnimationActive={false} />
          {props.withFeatures !== null && <Bar dataKey="with" name={t("valuation.summary.withFeatures")} fill="var(--accent)" isAnimationActive={false} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function DcfTable(props: { baseline: Wire<CompanyValue>; withFeatures: Wire<CompanyValue> | null; months: number }): JSX.Element {
  const { t, language }: Text = useText();
  const lines: { key: string; label: string; read: (value: Wire<CompanyValue>) => string; strong: boolean }[] = [
    { key: "pv", label: t("valuation.dcf.cashFlows", { months: props.months }), read: (value: Wire<CompanyValue>): string => value.presentValueOfCashFlows, strong: false },
    { key: "exit", label: t("valuation.dcf.exitRevenue"), read: (value: Wire<CompanyValue>): string => value.exitNetRevenue, strong: false },
    { key: "terminal", label: t("valuation.dcf.terminal"), read: (value: Wire<CompanyValue>): string => value.terminalValue, strong: false },
    { key: "pvTerminal", label: t("valuation.dcf.terminalToday"), read: (value: Wire<CompanyValue>): string => value.presentValueOfTerminal, strong: false },
    { key: "ev", label: t("valuation.dcf.enterprise"), read: (value: Wire<CompanyValue>): string => value.enterpriseValue, strong: true },
    { key: "cash", label: t("valuation.dcf.cash"), read: (value: Wire<CompanyValue>): string => value.cash, strong: false },
    { key: "equity", label: t("valuation.dcf.equity"), read: (value: Wire<CompanyValue>): string => value.equityValue, strong: true },
  ];
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("valuation.dcf.title")}</h2>
        <p className="small muted">{t("valuation.dcf.sub", { rate: formatPercent(props.baseline.monthlyRate, language) })}</p>
      </div>
      <table className="scenarios-table">
        <thead>
          <tr>
            <th />
            <th className="num">{t("valuation.summary.withoutFeatures")}</th>
            {props.withFeatures !== null && <th className="num">{t("valuation.summary.withFeatures")}</th>}
          </tr>
        </thead>
        <tbody>
          {lines.map(
            (line: { key: string; label: string; read: (value: Wire<CompanyValue>) => string; strong: boolean }): JSX.Element => (
              <tr key={line.key} className={line.strong ? "fin-total" : ""}>
                <td>{line.label}</td>
                <td className="num">{formatMoneyCompact(line.read(props.baseline), language)}</td>
                {props.withFeatures !== null && <td className="num">{formatMoneyCompact(line.read(props.withFeatures), language)}</td>}
              </tr>
            ),
          )}
        </tbody>
      </table>
      <p className="small muted">{t("valuation.dcf.note")}</p>
    </section>
  );
}

function Sensitivity(props: { grid: Wire<SensitivityGrid> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("valuation.sensitivity.title")}</h2>
        <p className="small muted">{t("valuation.sensitivity.sub")}</p>
      </div>
      <table className="scenarios-table sensitivity">
        <thead>
          <tr>
            <th>{t("valuation.sensitivity.corner")}</th>
            {props.grid.multiples.map(
              (multiple: string): JSX.Element => (
                <th key={multiple} className="num">
                  {t("valuation.sensitivity.multiple", { multiple: formatCount(multiple, language, 1) })}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {props.grid.rates.map(
            (rate: string, row: number): JSX.Element => (
              <tr key={rate}>
                <th>{formatPercent(rate, language)}</th>
                {(props.grid.values[row] ?? []).map(
                  (value: string, column: number): JSX.Element => (
                    <td key={column} className={row === 1 && column === 1 ? "num current" : "num"}>
                      {formatMoneyCompact(value, language)}
                    </td>
                  ),
                )}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </section>
  );
}
