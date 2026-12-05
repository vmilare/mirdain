import type { JSX } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipValueType } from "recharts";
import { APP_NAME } from "../../../src/config/app.ts";
import type { CompanyOfficer } from "../../../src/domain/company-details.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import { HIGHLIGHT_KEYS } from "../../../src/model/company/financials.ts";
import type { HighlightColumn, HighlightKey, Highlights, ProductMix } from "../../../src/model/company/financials.ts";
import type { ActivityItem, CompanyOverview as Overview } from "../../../src/service/company-financials-service.ts";
import { fetchCompanyOverview } from "../api.ts";
import { formatCount, formatDate, formatMoneyCompact, formatPercentShort } from "../format.ts";
import { periodLabel } from "../period-label.ts";
import type { Route } from "../router.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { NoStatements } from "./CompanyStatements.tsx";

// Company › Overview (decision log 2026-12-03): the company at a glance,
// laid out like a data terminal's company page. Who it is (registration
// details, officers, who uses the app), how it's doing (the model's
// highlights on the last two LTM blocks, quarterly net revenue, the product
// mix) and what changed lately.

export interface CompanyOverviewProps {
  navigate: (route: Route) => void;
}

export function CompanyOverview(props: CompanyOverviewProps): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<Overview>> = useLoader((): Promise<Wire<Overview>> => fetchCompanyOverview(), "company-overview");
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  const view: Wire<Overview> | null = loaded.data;
  if (view === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  return (
    <div className="page stack">
      <div className="page-head">
        <div>
          <p className="crumbs">{t("nav.section.company.overview")}</p>
          <h1>{view.company?.name ?? t("company.title")}</h1>
          {view.company !== null && <p className="muted">{view.company.legalType}</p>}
        </div>
      </div>
      <StatusStrip view={view} navigate={props.navigate} />
      <div className="overview-grid">
        <div className="stack">
          <CorporateData view={view} />
          <People view={view} />
        </div>
        <div className="stack">
          {view.highlights === null ? <NoStatements navigate={props.navigate} /> : <HighlightsPanel highlights={view.highlights} navigate={props.navigate} />}
          {view.highlights !== null && <MixPanel mix={view.highlights.mix} products={view.products} navigate={props.navigate} />}
          <ActivityPanel items={view.activity} />
        </div>
      </div>
    </div>
  );
}

// ---------- The strip under the name ----------

function StatusStrip(props: { view: Wire<Overview>; navigate: (route: Route) => void }): JSX.Element {
  const { t, language }: Text = useText();
  const source: Wire<Overview>["source"] = props.view.source;
  const ceo: CompanyOfficer | undefined = props.view.details?.officers[0];
  let status: string = t("overview.status.noStatements");
  if (source !== null && source.signed !== null && source.signedIsLatest) {
    status = t("overview.status.signed", { name: source.signed.signedBy, date: formatDate(source.signed.signedOn, language) });
  } else if (source !== null) {
    status = t("overview.status.notSigned");
  }
  return (
    <section className="panel strip">
      <div>
        <span className="name">{t("overview.status.title")}</span>
        <span>{status}</span>
      </div>
      <div>
        <span className="name">{t("overview.statements")}</span>
        {source === null ? (
          <span className="muted">—</span>
        ) : (
          <button type="button" className="link-button" onClick={(): void => props.navigate({ page: "company", section: "statements" })}>
            {source.fileName}
          </button>
        )}
      </div>
      <div>
        <span className="name">{t("overview.sector")}</span>
        <span>{props.view.company?.legalType ?? "—"}</span>
      </div>
      <div>
        <span className="name">{ceo?.role ?? t("overview.ceo")}</span>
        <span>{ceo?.name ?? "—"}</span>
      </div>
    </section>
  );
}

// ---------- Who the company is ----------

function CorporateData(props: { view: Wire<Overview> }): JSX.Element {
  const { t }: Text = useText();
  const details: Wire<Overview>["details"] = props.view.details;
  return (
    <section className="panel stack-tight">
      <div className="panel-title-row">
        <h2>{t("overview.corporate.title")}</h2>
        {details !== null && details.website !== "" && <span className="small muted">{details.website}</span>}
      </div>
      {details === null ? (
        <p className="muted">{t("overview.corporate.none")}</p>
      ) : (
        <>
          <dl className="dl">
            <dt>{t("overview.corporate.headquarters")}</dt>
            <dd>{details.headquarters}</dd>
            <dt>{t("overview.corporate.founded")}</dt>
            <dd>{details.founded}</dd>
          </dl>
          <p>{details.description}</p>
          <div className="chips">
            <span className="small muted">{t("overview.corporate.tags")}</span>
            {details.tags.map(
              (tag: string): JSX.Element => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ),
            )}
          </div>
        </>
      )}
    </section>
  );
}

function People(props: { view: Wire<Overview> }): JSX.Element {
  const { t }: Text = useText();
  const officers: CompanyOfficer[] = props.view.details?.officers ?? [];
  return (
    <section className="panel stack-tight">
      <h2>{t("overview.people.officers")}</h2>
      <table className="scenarios-table">
        <tbody>
          {officers.map(
            (officer: CompanyOfficer): JSX.Element => (
              <tr key={officer.role}>
                <th>{officer.role}</th>
                <td>{officer.name}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      <h3>{t("overview.people.team", { app: APP_NAME })}</h3>
      <table className="scenarios-table">
        <tbody>
          {props.view.team.map(
            (user: Wire<User>): JSX.Element => (
              <tr key={user.id}>
                <th>{user.name}</th>
                <td>{t(`role.${user.role}`)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </section>
  );
}

// ---------- How it's doing ----------

const MONEY_KEYS: HighlightKey[] = ["netRevenue", "ebitda", "netIncome", "cash", "netBurn"];

function highlightText(key: HighlightKey, value: string | undefined, t: Text["t"], language: Text["language"]): string {
  if (value === undefined) {
    return "—";
  }
  if (MONEY_KEYS.includes(key)) {
    return formatMoneyCompact(value, language);
  }
  if (key === "runwayMonths") {
    return t("runway.months", { months: formatCount(value, language, 1) });
  }
  return formatPercentShort(value, language);
}

function HighlightsPanel(props: { highlights: Wire<Highlights>; navigate: (route: Route) => void }): JSX.Element {
  const { t, language }: Text = useText();
  const columns: Wire<HighlightColumn[]> = props.highlights.columns;
  const latest: Wire<HighlightColumn> | undefined = columns[columns.length - 1];
  return (
    <section className="panel stack-tight">
      <div className="panel-title-row">
        <h2>{t("overview.highlights.title")}</h2>
        <button type="button" className="link-button small" onClick={(): void => props.navigate({ page: "company", section: "statements" })}>
          {t("overview.highlights.more")}
        </button>
      </div>
      <div className="highlights-grid">
        <table className="scenarios-table">
          <thead>
            <tr>
              <th />
              {columns.map(
                (column: Wire<HighlightColumn>, index: number): JSX.Element => (
                  <th key={index} className="num">
                    {periodLabel(column.period, false, t, language)}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {HIGHLIGHT_KEYS.map(
              (key: HighlightKey): JSX.Element => (
                <tr key={key}>
                  <td title={t(`overview.highlights.help.${key}`)}>{t(`overview.highlights.keys.${key}`)}</td>
                  {columns.map(
                    (column: Wire<HighlightColumn>, index: number): JSX.Element => (
                      <td key={index} className="num">
                        {highlightText(key, column.values[key], t, language)}
                      </td>
                    ),
                  )}
                </tr>
              ),
            )}
          </tbody>
        </table>
        <div className="stack-tight">
          <h3>{t("overview.highlights.quarters")}</h3>
          <QuarterChart quarters={props.highlights.quarters} />
          {latest?.values.revenueGrowth !== undefined && (
            <p className="growth">
              <strong>{formatPercentShort(latest.values.revenueGrowth, language)}</strong> <span className="small muted">{t("overview.highlights.growth")}</span>
            </p>
          )}
        </div>
      </div>
      <p className="small muted">{t("overview.highlights.source")}</p>
    </section>
  );
}

interface QuarterPoint {
  quarter: string;
  netRevenue: number;
}

// Numbers here only size the bars; the tooltip shows the model's decimals.
function QuarterChart(props: { quarters: Wire<Highlights>["quarters"] }): JSX.Element {
  const { language }: Text = useText();
  const points: QuarterPoint[] = props.quarters.map((quarter: Wire<Highlights>["quarters"][number]): QuarterPoint => ({
    quarter: quarter.quarter.replace("-", " "),
    netRevenue: Number(quarter.netRevenue),
  }));
  return (
    <div className="runway-chart">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={points} margin={{ top: 20, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="quarter" tick={{ fontSize: 11, fill: "var(--muted)" }} />
          <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} width={64} tickFormatter={(value: number): string => formatMoneyCompact(String(value), language)} />
          <Tooltip formatter={(value: TooltipValueType | undefined): string => formatMoneyCompact(String(value ?? ""), language)} />
          <Bar dataKey="netRevenue" fill="var(--accent)" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function MixPanel(props: { mix: Wire<ProductMix[]>; products: { id: string; name: string }[]; navigate: (route: Route) => void }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <section className="panel stack-tight">
      <h2>{t("overview.mix.title")}</h2>
      <table className="scenarios-table">
        <thead>
          <tr>
            <th>{t("overview.mix.product")}</th>
            <th className="num">{t("overview.mix.netRevenue")}</th>
            <th className="num">{t("overview.mix.share")}</th>
            <th className="num">{t("overview.mix.growth")}</th>
          </tr>
        </thead>
        <tbody>
          {props.mix.map(
            (item: Wire<ProductMix>): JSX.Element => (
              <tr key={item.productId}>
                <td>
                  <button type="button" className="link-button" onClick={(): void => props.navigate({ page: "product", productId: item.productId })}>
                    {props.products.find((product: { id: string; name: string }): boolean => product.id === item.productId)?.name ?? item.productId}
                  </button>
                </td>
                <td className="num">{formatMoneyCompact(item.netRevenue, language)}</td>
                <td className="num">{formatPercentShort(item.share, language)}</td>
                <td className="num">{item.growth === null ? "—" : formatPercentShort(item.growth, language)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </section>
  );
}

function ActivityPanel(props: { items: Wire<ActivityItem[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <section className="panel stack-tight">
      <h2>{t("overview.activity.title")}</h2>
      {props.items.length === 0 ? (
        <p className="muted">{t("overview.activity.none")}</p>
      ) : (
        <ul className="list-plain stack-tight">
          {props.items.map(
            (item: Wire<ActivityItem>, index: number): JSX.Element => (
              <li key={index}>
                {t(`overview.activity.${item.kind}`, { by: item.by, subject: item.subject ?? "" })} <span className="small muted">· {formatDate(item.date, language)}</span>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
