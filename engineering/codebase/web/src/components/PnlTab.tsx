import { useState } from "react";
import type { JSX } from "react";
import type { PnlLine, PnlMonth } from "../../../src/model/retention-case.ts";
import { PNL_LINES } from "../../../src/model/retention-case.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import type { CaseResults, CaseView } from "../../../src/service/case-service.ts";
import { fetchResults } from "../api.ts";
import { breakEvenText } from "../break-even-text.ts";
import { formatCount, formatMoney } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

export interface PnlTabProps {
  initiativeId: string;
  view: Wire<CaseView>;
  refreshKey: number;
}

// Lines that count customers, not money.
const CUSTOMER_LINES: PnlLine[] = ["customersWithout", "customersWith", "featureUsers", "incrementalCustomers"];

// Lines a CFO reads first; shown in bold.
const TOTAL_LINES: PnlLine[] = ["grossRevenue", "netRevenue", "totalCosts", "netImpact", "cumulativeNetImpact"];

// The monthly P&L (F1) for one scenario, with payback and break-even (F14).
// Every number here was computed by the model on the server; the browser
// only formats it.
export function PnlTab(props: PnlTabProps): JSX.Element {
  const { t, language }: Text = useText();
  const [scenario, setScenario]: State<ScenarioName> = useState<ScenarioName>("base");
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
  const rows: Wire<PnlMonth>[] = results.data.scenarios[scenario].rows;
  const paybackMonth: number | null = results.data.scenarios[scenario].paybackMonth;

  return (
    <div>
      <div className="toolbar">
        <span>{t("pnl.scenario")}:</span>
        {SCENARIO_NAMES.map(
          (name: ScenarioName): JSX.Element => (
            <button key={name} className={scenario === name ? "tab active" : "tab"} onClick={(): void => setScenario(name)}>
              {t(`scenario.${name}`)}
            </button>
          ),
        )}
      </div>

      <div className="summary">
        <p>
          {paybackMonth === null
            ? t("pnl.noPayback", { months: props.view.initiative.horizonMonths })
            : t("pnl.payback", { month: paybackMonth })}
        </p>
        <p>{breakEvenText(results.data.breakEven, props.view, t, language)}</p>
      </div>

      <div className="table-scroll">
        <table className="pnl">
          <thead>
            <tr>
              <th className="sticky">{t("pnl.line")}</th>
              {rows.map(
                (row: Wire<PnlMonth>): JSX.Element => (
                  <th key={row.month}>{t("pnl.month", { month: row.month })}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {PNL_LINES.map(
              (line: PnlLine): JSX.Element => (
                <tr key={line} className={TOTAL_LINES.includes(line) ? "total" : ""}>
                  <th className="sticky">{t(`pnl.lines.${line}`)}</th>
                  {rows.map(
                    (row: Wire<PnlMonth>): JSX.Element => (
                      <td key={row.month} className={row[line].startsWith("-") ? "negative" : ""}>
                        {formatCell(line, row[line], language)}
                      </td>
                    ),
                  )}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Whole reais and whole customers: cents add noise to a projection.
function formatCell(line: PnlLine, value: string, language: Language): string {
  if (CUSTOMER_LINES.includes(line)) {
    return formatCount(value, language, 0);
  }
  return formatMoney(value, language, 0);
}
