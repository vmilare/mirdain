import type { JSX } from "react";
import type { PnlLine } from "../../../src/domain/pnl-lines.ts";
import type { ProductFinancialLine } from "../../../src/model/company/financials.ts";
import type { ProductPnl, ProductPnlColumn } from "../../../src/service/product-overview-service.ts";
import { fetchProductPnl } from "../api.ts";
import { formatThousands } from "../format.ts";
import { periodLabel } from "../period-label.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// A product's own P&L (founder, 2026-12-04): its lines in the company's
// statements, twelve months at a time, the last two years of figures and
// the pro forma's next three without any feature. Its own lines sit under
// their type ("of which Interchange revenue"). The numbers are the model's:
// the statements' months and the pro forma.

interface PnlRow {
  line: ProductFinancialLine;
  style: "item" | "subtotal" | "total";
}

const ROWS: PnlRow[] = [
  { line: "grossRevenue", style: "item" },
  { line: "revenueTaxes", style: "item" },
  { line: "netRevenue", style: "subtotal" },
  { line: "costToServe", style: "item" },
  { line: "acquisitionCost", style: "item" },
  { line: "fixedCosts", style: "item" },
  { line: "contribution", style: "total" },
];

export function ProductPnlPanel(props: { productId: string; sold: boolean }): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<ProductPnl>> = useLoader((): Promise<Wire<ProductPnl>> => fetchProductPnl(props.productId), `pnl:${props.productId}`);
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("productPnl.title")}</h2>
        <p className="small muted">{t(props.sold ? "productPnl.sub" : "productPnl.subNew")}</p>
      </div>
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {loaded.data !== null && loaded.data.columns.length === 0 && <p className="small muted">{t(props.sold ? "productPnl.none" : "productPnl.noneNew")}</p>}
      {loaded.data !== null && loaded.data.columns.length > 0 && <PnlTable pnl={loaded.data} />}
    </section>
  );
}

function PnlTable(props: { pnl: Wire<ProductPnl> }): JSX.Element {
  const { t, language }: Text = useText();
  const rows: JSX.Element[] = [];
  for (const row of ROWS) {
    rows.push(
      <tr key={row.line} className={`fin-${row.style}`}>
        <td>{t(`productPnl.lines.${row.line}`)}</td>
        {props.pnl.columns.map(
          (column: Wire<ProductPnlColumn>, index: number): JSX.Element => (
            <td key={index} className="num">
              {formatThousands(column.lines[row.line] ?? "0", language)}
            </td>
          ),
        )}
      </tr>,
    );
    for (const own of props.pnl.ownLines.filter((line: Wire<PnlLine>): boolean => line.category === row.line)) {
      rows.push(
        <tr key={`own-${own.id}`} className="fin-split fin-own-line">
          <td>{t("financials.ownLine", { name: own.name })}</td>
          {props.pnl.columns.map(
            (column: Wire<ProductPnlColumn>, index: number): JSX.Element => (
              <td key={index} className="num">
                {formatThousands(column.details.find((item: Wire<ProductPnlColumn>["details"][number]): boolean => item.lineId === own.id)?.value ?? "0", language)}
              </td>
            ),
          )}
        </tr>,
      );
    }
  }
  return (
    <div className="table-scroll">
      <table className="fin-table">
        <tbody>
          <tr className="fin-statement">
            <th>
              {t("productPnl.title")}
              <span className="fin-kind">{t("financials.unit")}</span>
            </th>
            {props.pnl.columns.map(
              (column: Wire<ProductPnlColumn>, index: number): JSX.Element => (
                <th key={index} className={column.projected ? "num projected" : "num"}>
                  {periodLabel(column.period, column.projected, t, language)}
                  <span className="fin-kind">{column.projected ? t("financials.projected") : t("financials.actual")}</span>
                </th>
              ),
            )}
          </tr>
          {rows}
        </tbody>
      </table>
    </div>
  );
}
