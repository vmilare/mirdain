import type { JSX } from "react";
import type { FeatureEffect, FinancialLine, FinancialPeriod, ProductFinancialLine, ProductFinancials } from "../../../src/model/company/financials.ts";
import { formatThousands } from "../format.ts";
import { cellsTitle, periodLabel } from "../period-label.ts";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// The three statements in one table, one under the other: a row per line,
// a column per period, in R$ thousand. Sharing the columns lines a month
// up across the income statement, the balance sheet and the cash flow, so
// the reader follows profit into cash and the balance sheet (founder,
// 2026-12-03). Every figure comes from the model; hovering one shows the
// cell it came from (or that the model computed it). Company › Financial
// statements shows actual periods, Company › Pro forma projected ones.

export type StatementName = "income" | "balance" | "cashFlow";

export const STATEMENT_NAMES: StatementName[] = ["income", "balance", "cashFlow"];

// Whether the file had this statement: the income statement always; the
// balance sheet and cash flow only when Finance filled their sheets.
export function hasStatement(periods: Wire<FinancialPeriod[]>, statement: StatementName): boolean {
  for (const period of periods) {
    if (statement === "income") {
      return true;
    }
    if (statement === "balance" && period.company.totalAssets !== undefined) {
      return true;
    }
    if (statement === "cashFlow" && period.company.netCashChange !== undefined) {
      return true;
    }
  }
  return false;
}

type RowStyle = "item" | "subtotal" | "total";

interface LayoutRow {
  // A section heading has no line.
  line: FinancialLine | null;
  section: "revenue" | "costs" | "result" | "assets" | "liabilities" | "equity" | "operating" | "investing" | "financing" | null;
  style: RowStyle;
  // Lines split by product when asked: the products' own figures. The
  // features switched on show under the line their money lands on (4B).
  productLine: (ProductFinancialLine & FinancialLine) | null;
}

function row(line: FinancialLine, style: RowStyle, productLine: (ProductFinancialLine & FinancialLine) | null = null): LayoutRow {
  return { line: line, section: null, style: style, productLine: productLine };
}

function section(name: NonNullable<LayoutRow["section"]>): LayoutRow {
  return { line: null, section: name, style: "item", productLine: null };
}

const LAYOUTS: Record<StatementName, LayoutRow[]> = {
  income: [
    section("revenue"),
    row("grossRevenue", "item", "grossRevenue"),
    row("revenueTaxes", "item", "revenueTaxes"),
    row("netRevenue", "total"),
    section("costs"),
    row("costToServe", "item", "costToServe"),
    row("grossProfit", "subtotal"),
    row("acquisitionCost", "item", "acquisitionCost"),
    row("fixedCosts", "item", "fixedCosts"),
    row("operatingExpenses", "subtotal"),
    section("result"),
    row("ebitda", "total"),
    row("depreciation", "item"),
    row("operatingProfit", "subtotal"),
    row("incomeTax", "item"),
    row("netIncome", "total"),
  ],
  balance: [
    section("assets"),
    row("cashAtMonthEnd", "item"),
    row("customerFunds", "item"),
    row("receivables", "item"),
    row("fixedAssets", "item"),
    row("totalAssets", "total"),
    section("liabilities"),
    row("customerBalances", "item"),
    row("payables", "item"),
    row("totalLiabilities", "subtotal"),
    section("equity"),
    row("shareCapital", "item"),
    row("retainedEarnings", "item"),
    row("totalEquity", "subtotal"),
    row("liabilitiesAndEquity", "total"),
  ],
  cashFlow: [
    section("operating"),
    row("netIncome", "item"),
    row("depreciation", "item"),
    row("workingCapitalChange", "item"),
    row("operatingCashFlow", "subtotal"),
    section("investing"),
    row("capexOutflow", "item"),
    row("investingCashFlow", "subtotal"),
    section("financing"),
    row("equityRaised", "item"),
    row("financingCashFlow", "subtotal"),
    row("netCashChange", "total"),
    row("cashAtMonthEnd", "item"),
  ],
};

export interface TableProduct {
  id: string;
  name: string;
  ownLines: { id: string; name: string; category: string }[];
}

export interface FinancialTableProps {
  // In this order, each under its own heading row.
  statements: StatementName[];
  periods: Wire<FinancialPeriod[]>;
  // Each with its own accepted P&L lines (founder, 2026-12-04), shown
  // under the product's row of their type.
  products: TableProduct[];
  features: { featureId: string; name: string }[];
  splitByProduct: boolean;
}

export function FinancialTable(props: FinancialTableProps): JSX.Element {
  return (
    <div className="table-scroll">
      <table className="fin-table">
        {props.statements.map(
          (statement: StatementName): JSX.Element => (
            <StatementBody key={statement} statement={statement} table={props} />
          ),
        )}
      </table>
    </div>
  );
}

function StatementBody(props: { statement: StatementName; table: FinancialTableProps }): JSX.Element {
  const { t }: Text = useText();
  const rows: JSX.Element[] = [];
  for (const layout of LAYOUTS[props.statement]) {
    for (const element of layoutRows(layout, props.statement, props.table, t)) {
      rows.push(element);
    }
  }
  return (
    <tbody id={`statement-${props.statement}`}>
      <StatementHeader statement={props.statement} periods={props.table.periods} />
      {rows}
    </tbody>
  );
}

// Each statement opens with its name and the periods again, so a column
// still reads when the cash flow is far down the page.
function StatementHeader(props: { statement: StatementName; periods: Wire<FinancialPeriod[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <tr className="fin-statement">
      <th>
        {t(`financials.statements.${props.statement}`)}
        <span className="fin-kind">{t("financials.unit")}</span>
      </th>
      {props.periods.map(
        (period: Wire<FinancialPeriod>, index: number): JSX.Element => (
          <th key={index} className={period.projected ? "num projected" : "num"}>
            {periodLabel(period.period, period.projected, t, language)}
            <span className="fin-kind">{period.projected ? t("financials.projected") : t("financials.actual")}</span>
          </th>
        ),
      )}
    </tr>
  );
}

function layoutRows(layout: LayoutRow, statement: StatementName, props: FinancialTableProps, t: Text["t"]): JSX.Element[] {
  if (layout.line === null) {
    return [
      <tr key={`section-${layout.section ?? ""}`} className="fin-section">
        <th colSpan={props.periods.length + 1}>{t(`financials.sections.${layout.section ?? "revenue"}`)}</th>
      </tr>,
    ];
  }
  const line: FinancialLine = layout.line;
  const result: JSX.Element[] = [<LineRow key={`${statement}-${line}`} line={line} style={layout.style} periods={props.periods} />];
  if (layout.productLine !== null && props.splitByProduct) {
    for (const product of props.products) {
      result.push(<ProductRow key={`${line}-${product.id}`} productId={product.id} name={product.name} line={layout.productLine} periods={props.periods} />);
      for (const own of product.ownLines) {
        if (own.category === layout.productLine) {
          result.push(<OwnLineRow key={`${line}-${product.id}-${own.id}`} productId={product.id} lineId={own.id} name={own.name} periods={props.periods} />);
        }
      }
      // Split by product, a feature's part sits under its own product.
      pushFeatureRows(result, props, layout.productLine, product.id);
    }
    return result;
  }
  if (layout.productLine !== null) {
    pushFeatureRows(result, props, layout.productLine, null);
  }
  return result;
}

// productId: only that product's features; null for every feature.
function pushFeatureRows(result: JSX.Element[], props: FinancialTableProps, line: ProductFinancialLine & FinancialLine, productId: string | null): void {
  for (const feature of props.features) {
    const landing: string | null = productOfFeature(props.periods, feature.featureId);
    if ((productId === null || landing === productId) && landsOn(props.periods, feature.featureId, line)) {
      result.push(<FeatureRow key={`${line}-${feature.featureId}`} featureId={feature.featureId} name={feature.name} line={line} periods={props.periods} />);
    }
  }
}

function productOfFeature(periods: Wire<FinancialPeriod[]>, featureId: string): string | null {
  for (const period of periods) {
    const effect: Wire<FeatureEffect> | undefined = period.features.find((item: Wire<FeatureEffect>): boolean => item.featureId === featureId);
    if (effect !== undefined) {
      return effect.productId;
    }
  }
  return null;
}

function LineRow(props: { line: FinancialLine; style: RowStyle; periods: Wire<FinancialPeriod[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <tr className={`fin-${props.style}`}>
      <td>{t(`financials.lines.${props.line}`)}</td>
      {props.periods.map((period: Wire<FinancialPeriod>, index: number): JSX.Element => {
        const value: string | undefined = period.company[props.line];
        return (
          <td key={index} className="num" title={cellsTitle(period.cells[props.line], t)}>
            {value === undefined ? "—" : formatThousands(value, language)}
          </td>
        );
      })}
    </tr>
  );
}

function ProductRow(props: { productId: string; name: string; line: ProductFinancialLine & FinancialLine; periods: Wire<FinancialPeriod[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <tr className="fin-split">
      <td>{props.name}</td>
      {props.periods.map((period: Wire<FinancialPeriod>, index: number): JSX.Element => {
        const product: Wire<ProductFinancials> | undefined = period.products.find((item: Wire<ProductFinancials>): boolean => item.productId === props.productId);
        const value: string | undefined = product?.lines[props.line];
        return (
          <td key={index} className="num" title={cellsTitle(period.cells[`${props.productId}|${props.line}`], t)}>
            {value === undefined ? "—" : formatThousands(value, language)}
          </td>
        );
      })}
    </tr>
  );
}

// One of the product's own lines, inside its product's figure above it.
function OwnLineRow(props: { productId: string; lineId: string; name: string; periods: Wire<FinancialPeriod[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <tr className="fin-split fin-own-line">
      <td>{t("financials.ownLine", { name: props.name })}</td>
      {props.periods.map((period: Wire<FinancialPeriod>, index: number): JSX.Element => {
        const product: Wire<ProductFinancials> | undefined = period.products.find((item: Wire<ProductFinancials>): boolean => item.productId === props.productId);
        const value: string | undefined = product?.details.find((item: Wire<ProductFinancials>["details"][number]): boolean => item.lineId === props.lineId)?.value;
        return (
          <td key={index} className="num" title={cellsTitle(period.cells[`${props.productId}|line:${props.lineId}`], t)}>
            {value === undefined ? "—" : formatThousands(value, language)}
          </td>
        );
      })}
    </tr>
  );
}

// The part of a line a feature's money makes (4B): its gross revenue, its
// taxes on revenue, or its costs on the cost line it lands on.
function featurePart(effect: Wire<FeatureEffect>, line: ProductFinancialLine): string | undefined {
  if (line === "grossRevenue" && effect.revenueLine.category === "grossRevenue") {
    return effect.grossRevenue;
  }
  if (line === "revenueTaxes") {
    return effect.revenueTaxes;
  }
  if (effect.costLine.category === line) {
    return effect.costs;
  }
  return undefined;
}

function landsOn(periods: Wire<FinancialPeriod[]>, featureId: string, line: ProductFinancialLine): boolean {
  for (const period of periods) {
    const effect: Wire<FeatureEffect> | undefined = period.features.find((item: Wire<FeatureEffect>): boolean => item.featureId === featureId);
    if (effect !== undefined && featurePart(effect, line) !== undefined) {
      return true;
    }
  }
  return false;
}

function FeatureRow(props: { featureId: string; name: string; line: ProductFinancialLine; periods: Wire<FinancialPeriod[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <tr className="fin-split fin-feature">
      <td>{t("financials.featurePart", { name: props.name })}</td>
      {props.periods.map((period: Wire<FinancialPeriod>, index: number): JSX.Element => {
        const effect: Wire<FeatureEffect> | undefined = period.features.find((item: Wire<FeatureEffect>): boolean => item.featureId === props.featureId);
        const value: string | undefined = effect === undefined ? undefined : featurePart(effect, props.line);
        return (
          <td key={index} className="num" title={t("financials.fromCase")}>
            {value === undefined ? "—" : formatThousands(value, language)}
          </td>
        );
      })}
    </tr>
  );
}
