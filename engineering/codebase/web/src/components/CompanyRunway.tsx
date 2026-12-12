import type { JSX, ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipValueType } from "recharts";
import type { BurnAnalysis, BurnMonth } from "../../../src/model/company/financials.ts";
import type { CompanyBurnView } from "../../../src/service/company-financials-service.ts";
import { fetchCompanyBurn } from "../api.ts";
import { formatCount, formatMoneyCompact, formatMonth, formatThousands } from "../format.ts";
import { shortMonth } from "../period-label.ts";
import type { Route } from "../router.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { NoStatements } from "./CompanyStatements.tsx";
import { SourceLine } from "./SourceLine.tsx";

// Company › Company projections › Cash burn and runway (PRD 02, R11): how fast the company uses
// cash, why (the bridge from net income, from the cash flow statement), how
// many months it has left at that pace, and what the pro forma says. The
// model computes all of it from the statements Finance uploaded.

// The bridge shows the last year, month by month.
const BRIDGE_MONTHS: number = 12;

export function RunwayPanel(props: { navigate: (route: Route) => void; onOpenProForma: () => void }): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<CompanyBurnView>> = useLoader((): Promise<Wire<CompanyBurnView>> => fetchCompanyBurn(), "company-burn");
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  const view: Wire<CompanyBurnView> | null = loaded.data;
  return (
    <div className="stack">
      {view !== null && <SourceLine source={view.source} />}
      {view === null && <p className="muted">{t("app.loading")}</p>}
      {view !== null && (view.burn === null || view.burn.cash === null) && <NoStatements navigate={props.navigate} />}
      {view !== null && view.burn !== null && view.burn.cash !== null && (
        <>
          <Summary burn={view.burn} proForma={view.proForma} onOpenProForma={props.onOpenProForma} />
          <Bridge months={view.burn.months.slice(Math.max(0, view.burn.months.length - BRIDGE_MONTHS))} />
        </>
      )}
    </div>
  );
}

function Summary(props: { burn: Wire<BurnAnalysis>; proForma: Wire<CompanyBurnView>["proForma"]; onOpenProForma: () => void }): JSX.Element {
  const { t, language }: Text = useText();
  const burn: Wire<BurnAnalysis> = props.burn;
  return (
    <section className="panel stack">
      <div className="kpis">
        <div className="kpi">
          <span className="name">{t("runway.cash", { month: formatMonth(burn.asOf ?? "", language) })}</span>
          <span className="v">{formatMoneyCompact(burn.cash ?? "0", language)}</span>
        </div>
        <div className="kpi">
          <span className="name">{t("runway.burn")}</span>
          <span className="v">{burn.netBurnPerMonth === null ? "—" : formatMoneyCompact(burn.netBurnPerMonth, language)}</span>
          <span className="small muted">{t("runway.burnNote")}</span>
        </div>
        <div className="kpi">
          <span className="name">{t("runway.grossBurn")}</span>
          <span className="v">{burn.grossBurnPerMonth === null ? "—" : formatMoneyCompact(burn.grossBurnPerMonth, language)}</span>
          <span className="small muted">{t("runway.grossBurnNote")}</span>
        </div>
        <div className="kpi">
          <span className="name">{t("runway.runway")}</span>
          <span className="v">{burn.runwayMonths === null ? "—" : t("runway.months", { months: formatCount(burn.runwayMonths, language, 1) })}</span>
          {burn.lastMonthWithCash !== null && <span className="small muted">{t("runway.until", { month: formatMonth(burn.lastMonthWithCash, language) })}</span>}
        </div>
      </div>
      {burn.runwayMonths === null && <p>{t("runway.noBurn")}</p>}
      <CashChart burn={burn} />
      <p className="small muted">
        {t(burn.method === "cash-flow" ? "runway.formula" : "runway.formulaCashOnly", { from: formatMonth(burn.burnFrom ?? "", language), to: formatMonth(burn.burnTo ?? "", language) })}
      </p>
      {props.proForma !== null && (
        <p>
          {props.proForma.runsOut
            ? t("runway.proFormaRunsOut", { month: formatMonth(props.proForma.lastMonthWithCash ?? "", language) })
            : t("runway.proFormaLasts", { months: props.proForma.months, month: formatMonth(props.proForma.lastMonthWithCash ?? "", language) })}{" "}
          <button type="button" className="link-button" onClick={props.onOpenProForma}>
            {t("runway.openProForma")}
          </button>
        </p>
      )}
    </section>
  );
}

interface ChartPoint {
  month: string;
  actual: number | null;
  projected: number | null;
}

// Numbers here only place the line on the chart; the values shown come from
// the model's decimals.
function CashChart(props: { burn: Wire<BurnAnalysis> }): JSX.Element {
  const { t, language }: Text = useText();
  const points: ChartPoint[] = [];
  for (const month of props.burn.months) {
    points.push({ month: month.month, actual: Number(month.cash), projected: null });
  }
  const last: ChartPoint | undefined = points[points.length - 1];
  if (last !== undefined && props.burn.projection.length > 0) {
    // The projection starts where the actual line ends, so the two join.
    last.projected = last.actual;
  }
  for (const point of props.burn.projection) {
    points.push({ month: point.month, actual: null, projected: Number(point.cash) });
  }
  return (
    <div className="runway-chart">
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--muted)" }} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} width={72} tickFormatter={(value: number): string => formatMoneyCompact(String(value), language)} />
          <Tooltip
            formatter={(value: TooltipValueType | undefined): string => formatMoneyCompact(String(value ?? ""), language)}
            labelFormatter={(label: ReactNode): string => formatMonth(String(label), language)}
          />
          <Line type="monotone" dataKey="actual" name={t("runway.actual")} stroke="var(--accent)" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="projected" name={t("runway.projected")} stroke="var(--muted)" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// From net income to net burn, month by month: what the cash flow says the
// cash went on.
function Bridge(props: { months: Wire<BurnMonth[]> }): JSX.Element | null {
  const { t, language }: Text = useText();
  if (props.months.every((month: Wire<BurnMonth>): boolean => month.workingCapitalChange === null)) {
    return null;
  }
  const lines: { key: keyof Wire<BurnMonth>; label: string; total: boolean }[] = [
    { key: "netIncome", label: t("financials.lines.netIncome"), total: false },
    { key: "depreciation", label: t("financials.lines.depreciation"), total: false },
    { key: "workingCapitalChange", label: t("financials.lines.workingCapitalChange"), total: false },
    { key: "capexOutflow", label: t("financials.lines.capexOutflow"), total: false },
    { key: "netBurn", label: t("runway.bridge.netBurn"), total: true },
    { key: "equityRaised", label: t("financials.lines.equityRaised"), total: false },
    { key: "grossBurn", label: t("runway.grossBurn"), total: false },
    { key: "cash", label: t("financials.lines.cashAtMonthEnd"), total: true },
  ];
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("runway.bridge.title")}</h2>
        <p className="small muted">{t("runway.bridge.sub")}</p>
      </div>
      <div className="table-scroll">
        <table className="fin-table">
          <thead>
            <tr>
              <th className="fin-unit">{t("financials.unit")}</th>
              {props.months.map(
                (month: Wire<BurnMonth>): JSX.Element => (
                  <th key={month.month} className="num">
                    {shortMonth(month.month, language)}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {lines.map(
              (line: { key: keyof Wire<BurnMonth>; label: string; total: boolean }): JSX.Element => (
                <tr key={line.key} className={line.total ? "fin-total" : "fin-item"}>
                  <td>{line.label}</td>
                  {props.months.map((month: Wire<BurnMonth>): JSX.Element => {
                    const value: string | null = month[line.key];
                    return (
                      <td key={month.month} className="num">
                        {value === null ? "—" : formatThousands(value, language)}
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
