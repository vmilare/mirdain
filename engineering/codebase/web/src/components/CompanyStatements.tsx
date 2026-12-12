import { useState } from "react";
import type { JSX } from "react";
import { PERIOD_KINDS } from "../../../src/model/company/financials.ts";
import type { PeriodKind } from "../../../src/model/company/financials.ts";
import type { CompanyStatementsView } from "../../../src/service/company-financials-service.ts";
import { fetchCompanyStatements } from "../api.ts";
import type { Route } from "../router.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { FinancialTable, hasStatement, STATEMENT_NAMES } from "./FinancialTable.tsx";
import type { StatementName } from "./FinancialTable.tsx";
import { SourceLine } from "./SourceLine.tsx";

// Company › Financial statements (PRD 02, R10): the income statement, the
// balance sheet and the cash flow on one page, one under the other (founder,
// 2026-12-03), from the statements Finance uploaded, by month, quarter, LTM
// or year. Read-only: the upload and its checks
// are in Company › Company setup.

export interface CompanyStatementsProps {
  companyName: string | null;
  navigate: (route: Route) => void;
}

export function CompanyStatements(props: CompanyStatementsProps): JSX.Element {
  const { t }: Text = useText();
  const [kind, setKind]: State<PeriodKind> = useState<PeriodKind>("ltm");
  const [split, setSplit]: State<boolean> = useState<boolean>(false);
  const loaded: Loaded<Wire<CompanyStatementsView>> = useLoader((): Promise<Wire<CompanyStatementsView>> => fetchCompanyStatements(kind), `company-statements-${kind}`);
  return (
    <div className="page stack">
      <div className="page-head">
        <div>
          <p className="crumbs">{props.companyName ?? t("company.title")}</p>
          <h1>{t("nav.section.company.statements")}</h1>
          {loaded.data !== null && <SourceLine source={loaded.data.source} />}
        </div>
      </div>
      <div className="fin-controls">
        <PeriodPicker kind={kind} onChange={setKind} />
        <label className="fin-toggle">
          <input type="checkbox" checked={split} onChange={(): void => setSplit(!split)} />
          {t("financials.splitByProduct")}
        </label>
      </div>
      <Body loaded={loaded} split={split} navigate={props.navigate} />
    </div>
  );
}

function Body(props: { loaded: Loaded<Wire<CompanyStatementsView>>; split: boolean; navigate: (route: Route) => void }): JSX.Element {
  const { t }: Text = useText();
  if (props.loaded.error !== null) {
    return <p className="error">{t("app.error", { message: props.loaded.error })}</p>;
  }
  const view: Wire<CompanyStatementsView> | null = props.loaded.data;
  if (view === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  if (view.periods.length === 0) {
    return <NoStatements navigate={props.navigate} />;
  }
  const shown: StatementName[] = [];
  const missing: StatementName[] = [];
  for (const statement of STATEMENT_NAMES) {
    if (hasStatement(view.periods, statement)) {
      shown.push(statement);
    } else {
      missing.push(statement);
    }
  }
  return (
    <>
      <FinancialTable statements={shown} periods={view.periods} products={view.products} features={[]} splitByProduct={props.split} />
      {missing.map(
        (statement: StatementName): JSX.Element => (
          <p key={statement} className="panel muted">
            {t("financials.statementMissing", { statement: t(`financials.statements.${statement}`) })}
          </p>
        ),
      )}
      <p className="small muted">{t("financials.hoverHint")}</p>
    </>
  );
}

export function PeriodPicker(props: { kind: PeriodKind; onChange: (kind: PeriodKind) => void; kinds?: PeriodKind[] }): JSX.Element {
  const { t }: Text = useText();
  const kinds: PeriodKind[] = props.kinds ?? PERIOD_KINDS;
  return (
    <div className="seg" role="group" aria-label={t("financials.period.label")}>
      {kinds.map(
        (kind: PeriodKind): JSX.Element => (
          <button key={kind} type="button" aria-pressed={props.kind === kind} onClick={(): void => props.onChange(kind)}>
            {t(`financials.period.${kind}`)}
          </button>
        ),
      )}
    </div>
  );
}

export function NoStatements(props: { navigate: (route: Route) => void }): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="panel placeholder stack-tight">
      <p>{t("financials.noStatements")}</p>
      <div className="actions">
        <button type="button" onClick={(): void => props.navigate({ page: "company", section: "setup" })}>
          {t("financials.goToSetup")}
        </button>
      </div>
    </div>
  );
}
