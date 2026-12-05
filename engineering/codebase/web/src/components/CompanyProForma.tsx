import { useState } from "react";
import type { JSX } from "react";
import type { Derived } from "../../../src/model/company/statements.ts";
import type { FinancialPeriod, PeriodKind } from "../../../src/model/company/financials.ts";
import type { FeatureImpact, ProductDrivers, ProFormaDrivers } from "../../../src/model/company/pro-forma.ts";
import type { CashOutlook, FeatureSelection, ProFormaView } from "../../../src/service/company-financials-service.ts";
import { fetchProForma, proFormaWorkbookUrl, selectionsText } from "../api.ts";
import { formatCount, formatMoneyCompact, formatMonth, formatPercent, formatPercentShort } from "../format.ts";
import { cellsTitle, periodLabel } from "../period-label.ts";
import type { Route } from "../router.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { NoStatements, PeriodPicker } from "./CompanyStatements.tsx";
import { FeatureSwitches } from "./FeatureSwitches.tsx";
import { FinancialTable, STATEMENT_NAMES } from "./FinancialTable.tsx";
import { GoalsOnProForma } from "./GoalsOnProForma.tsx";
import { SourceLine } from "./SourceLine.tsx";

// Company › Company projections › Pro forma statements (PRD 02, R12;
// decision log 2026-12-03): the company's statements projected 36 months
// from its own last twelve, revenue as the anchor, with the features'
// cases switched on or off. The model makes every number; this panel shows
// them, the ratios behind them, and what the features change.

export interface ProjectionPanelProps {
  // The features switched on, shared by the projections' panels.
  selections: FeatureSelection[];
  onSelectionsChange: (selections: FeatureSelection[]) => void;
  navigate: (route: Route) => void;
}

export function ProFormaPanel(props: ProjectionPanelProps): JSX.Element {
  const { t, language }: Text = useText();
  const [kind, setKind]: State<PeriodKind> = useState<PeriodKind>("ltm");
  const [split, setSplit]: State<boolean> = useState<boolean>(false);
  const loaded: Loaded<Wire<ProFormaView>> = useLoader(
    (): Promise<Wire<ProFormaView>> => fetchProForma(props.selections, kind),
    `pro-forma-${kind}-${selectionsText(props.selections)}`,
  );
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  const view: Wire<ProFormaView> | null = loaded.data;
  return (
    <div className="stack">
      {view !== null && <SourceLine source={view.source} />}
      {view === null && <p className="muted">{t("app.loading")}</p>}
      {view !== null && view.drivers === null && <NoStatements navigate={props.navigate} />}
      {view !== null && view.drivers !== null && (
        <>
          <FeatureSwitches features={view.features} selections={props.selections} onChange={props.onSelectionsChange} navigate={props.navigate} />
          <Outlook view={view} />
          <GoalsOnProForma selections={props.selections} navigate={props.navigate} />
          <div className="fin-controls">
            <PeriodPicker kind={kind} onChange={setKind} />
            <label className="fin-toggle">
              <input type="checkbox" checked={split} onChange={(): void => setSplit(!split)} />
              {t("financials.splitByProduct")}
            </label>
            <a className="button small" href={proFormaWorkbookUrl(props.selections, kind, language)}>
              {t("financials.downloadProForma")}
            </a>
          </div>
          <FinancialTable statements={STATEMENT_NAMES} periods={columnsOf(view)} products={view.products} features={appliedNames(view)} splitByProduct={split} />
          <p className="small muted">{t("financials.hoverHint")}</p>
          <DriversPanel drivers={view.drivers} products={withDrivers(view)} />
        </>
      )}
    </div>
  );
}

// The last actual period first, so the projection reads on from it.
function columnsOf(view: Wire<ProFormaView>): Wire<FinancialPeriod[]> {
  const columns: Wire<FinancialPeriod[]> = [];
  if (view.lastActual !== null) {
    columns.push(view.lastActual);
  }
  for (const period of view.periods) {
    columns.push(period);
  }
  return columns;
}

function appliedNames(view: Wire<ProFormaView>): { featureId: string; name: string }[] {
  const names: { featureId: string; name: string }[] = [];
  for (const selection of view.applied) {
    const feature: Wire<ProFormaView>["features"][number] | undefined = view.features.find((item: Wire<ProFormaView>["features"][number]): boolean => item.featureId === selection.featureId);
    if (feature !== undefined) {
      names.push({ featureId: feature.featureId, name: feature.name });
    }
  }
  return names;
}

// ---------- What happens to cash, and what the features change ----------

function Outlook(props: { view: Wire<ProFormaView> }): JSX.Element | null {
  const { t }: Text = useText();
  const runway: Wire<ProFormaView>["runway"] = props.view.runway;
  if (runway === null) {
    return null;
  }
  const anyFeature: boolean = props.view.applied.length > 0;
  return (
    <section className="panel stack-tight">
      <h2>{t("proForma.outlook.title")}</h2>
      <div className="kpis">
        <CashTile label={t("proForma.outlook.baseline")} outlook={runway.baseline} />
        {anyFeature && <CashTile label={t("proForma.outlook.withFeatures")} outlook={runway.withFeatures} />}
      </div>
      {anyFeature && <ImpactTable impact={props.view.impact} />}
    </section>
  );
}

function CashTile(props: { label: string; outlook: Wire<CashOutlook> }): JSX.Element {
  const { t, language }: Text = useText();
  const outlook: Wire<CashOutlook> = props.outlook;
  const last: string = formatMonth(outlook.lastMonthWithCash ?? "", language);
  return (
    <div className="kpi">
      <span className="name">{props.label}</span>
      <span className="v">{outlook.runsOut ? t("proForma.outlook.runsOut", { month: last }) : t("proForma.outlook.lasts")}</span>
      <span className="small muted">{t("proForma.outlook.lowest", { month: formatMonth(outlook.lowestCash ?? "", language) })}</span>
    </div>
  );
}

function ImpactTable(props: { impact: Wire<FeatureImpact[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <div className="stack-tight">
      <h3>{t("proForma.impact.title")}</h3>
      <table className="scenarios-table">
        <thead>
          <tr>
            <th>{t("proForma.impact.period")}</th>
            <th className="num">{t("financials.lines.netRevenue")}</th>
            <th className="num">{t("financials.lines.ebitda")}</th>
            <th className="num">{t("financials.lines.netIncome")}</th>
            <th className="num">{t("proForma.impact.cash")}</th>
          </tr>
        </thead>
        <tbody>
          {props.impact.map(
            (row: Wire<FeatureImpact>, index: number): JSX.Element => (
              <tr key={index}>
                <td>{periodLabel(row.period, true, t, language)}</td>
                <td className="num">{formatMoneyCompact(row.netRevenue, language)}</td>
                <td className="num">{formatMoneyCompact(row.ebitda, language)}</td>
                <td className="num">{formatMoneyCompact(row.netIncome, language)}</td>
                <td className="num">{formatMoneyCompact(row.cash, language)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      <p className="small muted">{t("proForma.impact.note")}</p>
    </div>
  );
}

// ---------- The ratios behind the projection ----------

function DriversPanel(props: { drivers: Wire<ProFormaDrivers>; products: { id: string; name: string }[] }): JSX.Element {
  const { t, language }: Text = useText();
  const drivers: Wire<ProFormaDrivers> = props.drivers;
  const company: Wire<ProFormaDrivers>["company"] = drivers.company;
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("proForma.drivers.title")}</h2>
        <p className="small muted">{t("proForma.drivers.sub", { from: formatMonth(drivers.fromMonth, language), to: formatMonth(drivers.toMonth, language) })}</p>
      </div>
      <table className="scenarios-table">
        <thead>
          <tr>
            <th>{t("proForma.drivers.driver")}</th>
            {props.products.map(
              (product: { id: string; name: string }): JSX.Element => (
                <th key={product.id} className="num">
                  {product.name}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          <ProductDriverRow label={t("proForma.drivers.growth")} drivers={drivers.products} read={(item: Wire<ProductDrivers>): DriverCell => ({ text: t("proForma.drivers.growthValue", { month: formatPercent(item.monthlyGrowth.value, language), year: formatPercentShort(item.annualGrowth, language) }), derived: item.monthlyGrowth })} />
          <ProductDriverRow label={t("proForma.drivers.revenueTaxRate")} drivers={drivers.products} read={(item: Wire<ProductDrivers>): DriverCell => percentCell(item.revenueTaxRate, language)} />
          <ProductDriverRow label={t("proForma.drivers.costToServe")} drivers={drivers.products} read={(item: Wire<ProductDrivers>): DriverCell => percentCell(item.costToServeShare, language)} />
          <ProductDriverRow label={t("proForma.drivers.acquisition")} drivers={drivers.products} read={(item: Wire<ProductDrivers>): DriverCell => percentCell(item.acquisitionShare, language)} />
          <ProductDriverRow label={t("proForma.drivers.fixedCosts")} drivers={drivers.products} read={(item: Wire<ProductDrivers>): DriverCell => ({ text: formatMoneyCompact(item.fixedCostsPerMonth.value, language), derived: item.fixedCostsPerMonth })} />
        </tbody>
      </table>
      <table className="scenarios-table">
        <thead>
          <tr>
            <th>{t("proForma.drivers.companyDriver")}</th>
            <th className="num">{t("proForma.drivers.value")}</th>
          </tr>
        </thead>
        <tbody>
          <CompanyDriverRow label={t("proForma.drivers.depreciation")} cell={percentCell(company.depreciationShare, language)} />
          <CompanyDriverRow label={t("proForma.drivers.capex")} cell={percentCell(company.capexShare, language)} />
          <CompanyDriverRow label={t("proForma.drivers.incomeTax")} cell={taxCell(company, t, language)} />
          <CompanyDriverRow label={t("proForma.drivers.receivables")} cell={monthsCell(company.receivablesMonths, t("proForma.drivers.monthsOfRevenue"), language)} />
          <CompanyDriverRow label={t("proForma.drivers.payables")} cell={monthsCell(company.payablesMonths, t("proForma.drivers.monthsOfCosts"), language)} />
          <CompanyDriverRow label={t("proForma.drivers.customerBalances")} cell={monthsCell(company.customerBalancesMonths, t("proForma.drivers.monthsOfRevenue"), language)} />
        </tbody>
      </table>
      <details>
        <summary className="small">{t("proForma.method.title")}</summary>
        <ul className="small muted method-list">
          <li>{t(drivers.growthMethod === "ltm-over-prior" ? "proForma.method.growth" : "proForma.method.growthShort")}</li>
          <li>{t("proForma.method.costs")}</li>
          <li>{t("proForma.method.fixed")}</li>
          <li>{t("proForma.method.capex")}</li>
          <li>{t("proForma.method.workingCapital")}</li>
          <li>{t("proForma.method.tax")}</li>
          <li>{t("proForma.method.balance")}</li>
          <li>{t("proForma.method.features")}</li>
        </ul>
      </details>
    </section>
  );
}

interface DriverCell {
  text: string;
  derived: Wire<Derived> | null;
}

function percentCell(derived: Wire<Derived>, language: Text["language"]): DriverCell {
  return { text: formatPercentShort(derived.value, language), derived: derived };
}

// A company with no profit to tax has no effective rate: say the standard
// one stands in, so the reader doesn't take 34% for the company's own.
function taxCell(company: Wire<ProFormaDrivers>["company"], t: Text["t"], language: Text["language"]): DriverCell {
  const cell: DriverCell = percentCell(company.incomeTaxRate, language);
  if (company.incomeTaxRateSource === "statements") {
    return cell;
  }
  return { text: t("proForma.drivers.standardRate", { rate: cell.text }), derived: null };
}

// "2.0 months of gross revenue": unit is the translated "months of …".
function monthsCell(derived: Wire<Derived> | null, unit: string, language: Text["language"]): DriverCell {
  if (derived === null) {
    return { text: "—", derived: null };
  }
  return { text: `${formatCount(derived.value, language, 1)} ${unit}`, derived: derived };
}

function ProductDriverRow(props: { label: string; drivers: Wire<ProductDrivers[]>; read: (item: Wire<ProductDrivers>) => DriverCell }): JSX.Element {
  const { t }: Text = useText();
  return (
    <tr>
      <td>{props.label}</td>
      {props.drivers.map((item: Wire<ProductDrivers>): JSX.Element => {
        const cell: DriverCell = props.read(item);
        return (
          <td key={item.productId} className="num" title={cellsTitle(cell.derived?.cells, t)}>
            {cell.text}
          </td>
        );
      })}
    </tr>
  );
}

function CompanyDriverRow(props: { label: string; cell: DriverCell }): JSX.Element {
  const { t }: Text = useText();
  return (
    <tr>
      <td>{props.label}</td>
      <td className="num" title={cellsTitle(props.cell.derived?.cells, t)}>
        {props.cell.text}
      </td>
    </tr>
  );
}

// The projection's ratios exist only for products with statements: a new
// product (PRD 08) comes in through its launch case, so it has no column.
function withDrivers(view: Wire<ProFormaView>): Wire<ProFormaView>["products"] {
  const drivers: Wire<ProFormaView>["drivers"] = view.drivers;
  if (drivers === null) {
    return view.products;
  }
  return view.products.filter((product: Wire<ProFormaView>["products"][number]): boolean => drivers.products.some((item: { productId: string }): boolean => item.productId === product.id));
}
