import type { JSX, ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipValueType } from "recharts";
import type { Runway } from "../../../src/model/company/statements.ts";
import type { CompanySetupView } from "../../../src/service/company-setup-service.ts";
import { fetchCompanySetup } from "../api.ts";
import { formatCount, formatMoneyCompact, formatMonth } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// Company › Cash burn and runway (PRD 02, R11): how fast the company spends
// cash and how many months it has left. The model computes both, and the
// projection, from the statements Finance uploaded; this screen shows them
// with their formula.

type Setup = Wire<CompanySetupView>;

export interface CompanyRunwayProps {
  companyName: string | null;
}

export function CompanyRunway(props: CompanyRunwayProps): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Setup> = useLoader((): Promise<Setup> => fetchCompanySetup(), "company-runway");
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const runway: Wire<Runway> | null = loaded.data.runway;
  return (
    <div className="page stack">
      <div className="page-head">
        <div>
          <p className="crumbs">{props.companyName ?? t("company.title")}</p>
          <h1>{t("runway.title")}</h1>
          {runway !== null && !loaded.data.signedIsLatest && <p className="muted">{t("runway.notSigned")}</p>}
        </div>
      </div>
      {runway === null || runway.cash === null ? <p>{t("runway.noStatements")}</p> : <RunwayPanel runway={runway} />}
    </div>
  );
}

function RunwayPanel(props: { runway: Wire<Runway> }): JSX.Element {
  const { t, language }: Text = useText();
  const runway: Wire<Runway> = props.runway;
  const asOf: string = runway.asOf ?? "";
  const burnFrom: string = runway.series[runway.series.length - 4]?.month ?? asOf;
  return (
    <section className="panel stack">
      <div className="kpis">
        <div className="kpi">
          <span className="name">{t("runway.cash", { month: formatMonth(asOf, language) })}</span>
          <span className="v">{formatMoneyCompact(runway.cash ?? "0", language)}</span>
        </div>
        <div className="kpi">
          <span className="name">{t("runway.burn")}</span>
          <span className="v">{runway.burnPerMonth === null ? "—" : formatMoneyCompact(runway.burnPerMonth, language)}</span>
        </div>
        <div className="kpi">
          <span className="name">{t("runway.runway")}</span>
          <span className="v">{runway.months === null ? "—" : t("runway.months", { months: formatCount(runway.months, language, 1) })}</span>
        </div>
      </div>
      {runway.lastMonthWithCash === null ? <p>{t("runway.noBurn")}</p> : <p>{t("runway.until", { month: formatMonth(runway.lastMonthWithCash, language) })}</p>}
      <CashChart runway={runway} />
      <p className="small muted">{t("runway.formula", { from: formatMonth(burnFrom, language), to: formatMonth(asOf, language) })}</p>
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
function CashChart(props: { runway: Wire<Runway> }): JSX.Element {
  const { t, language }: Text = useText();
  const points: ChartPoint[] = [];
  for (const point of props.runway.series) {
    points.push({ month: point.month, actual: Number(point.cash), projected: null });
  }
  const last: ChartPoint | undefined = points[points.length - 1];
  if (last !== undefined && props.runway.projection.length > 0) {
    // The projection starts where the actual line ends, so the two join.
    last.projected = last.actual;
  }
  for (const point of props.runway.projection) {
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
