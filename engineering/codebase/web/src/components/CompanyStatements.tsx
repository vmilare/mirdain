import { useRef, useState } from "react";
import type { ChangeEvent, JSX, RefObject } from "react";
import type { User } from "../../../src/domain/portfolio.ts";
import type { ProductName } from "../../../src/io/statements-excel.ts";
import type { Derived, ProductProfile, ReplayMonth, StatementIssue, StatementLine, StatementRow } from "../../../src/model/company/statements.ts";
import type { CompanySetupView, ProductReplay } from "../../../src/service/company-setup-service.ts";
import { fetchCompanySetup, signCompanyProfile, statementsTemplateUrl, uploadCompanyStatements } from "../api.ts";
import { formatDate, formatMoney, formatMoneyCompact, formatMonth, formatPercent } from "../format.ts";
import { messageOf, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// Company › Financial statements: company setup (PRD 02), led by Finance.
// Upload the past statements (R3), see the app's checks (R5), the profile
// they give with each figure's cells (R4), the engine's replay of revenue
// (R6), sign the profile (R7) and see the statements themselves (R10).

type Setup = Wire<CompanySetupView>;

export interface CompanyStatementsProps {
  user: Wire<User>;
  companyName: string | null;
}

export function CompanyStatements(props: CompanyStatementsProps): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Setup> = useLoader((): Promise<Setup> => fetchCompanySetup(), "company-setup");
  const [fresh, setFresh]: State<Setup | null> = useState<Setup | null>(null);
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  const setup: Setup | null = fresh ?? loaded.data;
  if (setup === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  return (
    <div className="page stack">
      <div className="page-head">
        <div>
          <p className="crumbs">{props.companyName ?? t("company.title")}</p>
          <h1>{t("nav.section.company.statements")}</h1>
          <ProfileStatus setup={setup} />
        </div>
      </div>
      <UploadPanel setup={setup} user={props.user} onChanged={setFresh} />
      {setup.upload !== null && (
        <>
          <ChecksPanel setup={setup} />
          <ProfilePanel setup={setup} user={props.user} onChanged={setFresh} />
          <ReplayPanel setup={setup} />
          <StatementsTable setup={setup} />
        </>
      )}
    </div>
  );
}

function ProfileStatus(props: { setup: Setup }): JSX.Element {
  const { t, language }: Text = useText();
  const signed: Setup["signed"] = props.setup.signed;
  if (signed === null) {
    return <p className="muted">{t("setup.status.standard")}</p>;
  }
  const values: { name: string; date: string } = { name: signed.signedBy, date: formatDate(signed.signedOn, language) };
  if (props.setup.signedIsLatest) {
    return <p className="muted">{t("setup.status.signed", values)}</p>;
  }
  return <p className="muted">{t("setup.status.signedOlder", values)}</p>;
}

// ---------- Upload (R3) ----------

interface ChangingProps {
  setup: Setup;
  user: Wire<User>;
  onChanged: (setup: Setup) => void;
}

function UploadPanel(props: ChangingProps): JSX.Element {
  const { t, language }: Text = useText();
  const [busy, setBusy]: State<boolean> = useState<boolean>(false);
  const [error, setError]: State<string> = useState<string>("");
  // The <input type="file"> is hidden (its look can't be styled); the
  // button opens it.
  const picker: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement | null>(null);
  const canUpload: boolean = props.user.role === "finance" || props.user.role === "head-of-product";
  const upload: Setup["upload"] = props.setup.upload;

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const file: File | undefined = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) {
      return;
    }
    setBusy(true);
    setError("");
    uploadCompanyStatements(file)
      .then((setup: Setup): void => props.onChanged(setup))
      .catch((caught: unknown): void => setError(messageOf(caught)))
      .finally((): void => setBusy(false));
  }

  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("setup.upload.title")}</h2>
        <p className="small muted">{t("setup.upload.sub")}</p>
      </div>
      {upload === null ? (
        <p>{t("setup.upload.none")}</p>
      ) : (
        <p>
          {t("setup.upload.last", {
            file: upload.fileName,
            name: upload.uploadedBy,
            date: formatDate(upload.uploadedOn, language),
            count: upload.figures,
            from: formatMonth(upload.months[0] ?? "", language),
            to: formatMonth(upload.months[upload.months.length - 1] ?? "", language),
          })}
        </p>
      )}
      <div className="actions">
        <a href={statementsTemplateUrl(language)} download>
          {t("setup.upload.template")}
        </a>
        {canUpload && (
          <>
            <button type="button" className="primary" disabled={busy} onClick={(): void => picker.current?.click()}>
              {busy ? t("setup.upload.reading") : t("setup.upload.choose")}
            </button>
            <input ref={picker} type="file" accept=".xlsx" hidden onChange={choose} />
          </>
        )}
      </div>
      {!canUpload && <p className="small muted">{t("setup.upload.whoUploads")}</p>}
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}

// ---------- Checks (R5) ----------

function ChecksPanel(props: { setup: Setup }): JSX.Element {
  const { t }: Text = useText();
  const issues: Wire<StatementIssue[]> = props.setup.issues;
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("setup.checks.title")}</h2>
        <p className="small muted">{t("setup.checks.sub")}</p>
      </div>
      {issues.length === 0 ? (
        <p>{t("setup.checks.ok")}</p>
      ) : (
        <div className="warning stack-tight">
          <strong>{t("setup.checks.count", { count: issues.length })}</strong>
          <ul className="list-plain stack-tight">
            {issues.map(
              (issue: Wire<StatementIssue>, index: number): JSX.Element => (
                <li key={index}>
                  <IssueText issue={issue} products={props.setup.products} />
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </section>
  );
}

function IssueText(props: { issue: Wire<StatementIssue>; products: ProductName[] }): JSX.Element {
  const { t, language }: Text = useText();
  const issue: Wire<StatementIssue> = props.issue;
  const month: string = formatMonth(issue.month, language);
  const product: string = productLabel(issue.productId, props.products, t("setup.company"));
  if (issue.kind === "missing") {
    return <>{t("setup.checks.missing", { month: month, product: product, line: t(`company.lines.${issue.line}`) })}</>;
  }
  if (issue.kind === "negative") {
    return <>{t("setup.checks.negative", { month: month, product: product, line: t(`company.lines.${issue.line}`), cell: issue.cell })}</>;
  }
  return (
    <>
      {t("setup.checks.taxOutlier", { month: month, product: product, rate: formatPercent(issue.rate, language), typical: formatPercent(issue.typical, language) })}{" "}
      <span className="small muted">{t("setup.checks.cells", { cells: issue.cells.join(", ") })}</span>
    </>
  );
}

// ---------- The profile and its sign-off (R4, R7) ----------

interface ProfileLine {
  key: string;
  label: string;
  derived: Wire<Derived> | null;
  standard: string | null;
  money: boolean;
}

function ProfilePanel(props: ChangingProps): JSX.Element {
  const { t, language }: Text = useText();
  const [error, setError]: State<string> = useState<string>("");
  const proposed: Setup["proposed"] = props.setup.proposed;
  if (proposed === null) {
    return <></>;
  }
  const lines: ProfileLine[] = profileLines(props.setup, t("setup.company"), t);

  function sign(): void {
    setError("");
    signCompanyProfile()
      .then((setup: Setup): void => props.onChanged(setup))
      .catch((caught: unknown): void => setError(messageOf(caught)));
  }

  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("setup.profile.title")}</h2>
        <p className="small muted">
          {t("setup.profile.sub", { from: formatMonth(proposed.fromMonth ?? "", language), to: formatMonth(proposed.toMonth ?? "", language) })}
        </p>
      </div>
      <table className="scenarios-table">
        <thead>
          <tr>
            <th>{t("setup.profile.line")}</th>
            <th className="num">{t("setup.profile.company")}</th>
            <th className="num">{t("setup.profile.standard")}</th>
            <th>{t("setup.profile.from")}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(
            (line: ProfileLine): JSX.Element => (
              <tr key={line.key}>
                <td>{line.label}</td>
                <td className="num">
                  <strong>{line.derived === null ? t("setup.profile.none") : shown(line.derived.value, line.money, language)}</strong>
                </td>
                <td className="num muted">{line.standard === null ? t("setup.profile.none") : shown(line.standard, line.money, language)}</td>
                <td className="small muted">{line.derived === null ? "" : cellsText(line.derived.cells, t)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      <SignOff setup={props.setup} user={props.user} onSign={sign} />
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}

function SignOff(props: { setup: Setup; user: Wire<User>; onSign: () => void }): JSX.Element {
  const { t, language }: Text = useText();
  const signed: Setup["signed"] = props.setup.signed;
  if (props.setup.signedIsLatest && signed !== null) {
    return <p className="small">{t("setup.profile.signed", { name: signed.signedBy, date: formatDate(signed.signedOn, language) })}</p>;
  }
  if (props.user.role !== "finance") {
    return <p className="small muted">{t("setup.profile.financeSigns")}</p>;
  }
  return (
    <div className="actions">
      <button type="button" className="primary" onClick={props.onSign}>
        {t("setup.profile.sign")}
      </button>
      <span className="small muted">{t("setup.profile.signHelp")}</span>
    </div>
  );
}

function profileLines(setup: Setup, companyLabel: string, t: Text["t"]): ProfileLine[] {
  const proposed: Setup["proposed"] = setup.proposed;
  const lines: ProfileLine[] = [];
  if (proposed === null) {
    return lines;
  }
  for (const product of proposed.products) {
    const name: string = productLabel(product.productId, setup.products, companyLabel);
    lines.push({ key: `${product.productId}-tax`, label: t("setup.profile.revenueTaxRate", { product: name }), derived: productDerived(product, "tax"), standard: setup.standard.revenueTaxRate, money: false });
    lines.push({ key: `${product.productId}-fixed`, label: t("setup.profile.fixedCosts", { product: name }), derived: productDerived(product, "fixed"), standard: setup.standard.fixedCostsPerMonth, money: true });
  }
  lines.push({ key: "income-tax", label: t("setup.profile.incomeTax"), derived: proposed.incomeTaxRate, standard: setup.standard.incomeTaxRate, money: false });
  return lines;
}

function productDerived(product: Wire<ProductProfile>, which: "tax" | "fixed"): Wire<Derived> | null {
  if (which === "tax") {
    return product.revenueTaxRate;
  }
  return product.fixedCostsPerMonth;
}

function shown(value: string, money: boolean, language: Text["language"]): string {
  if (money) {
    return formatMoneyCompact(value, language);
  }
  return formatPercent(value, language);
}

function cellsText(cells: string[], t: Text["t"]): string {
  const first: string = cells[0] ?? "";
  if (cells.length <= 1) {
    return first;
  }
  return t("setup.profile.cells", { first: first, count: cells.length - 1 });
}

// ---------- Reconciliation (R6) ----------

function ReplayPanel(props: { setup: Setup }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("setup.replay.title")}</h2>
        <p className="small muted">{t("setup.replay.sub")}</p>
      </div>
      {props.setup.replay.map(
        (product: Wire<ProductReplay>): JSX.Element => (
          <div key={product.productId} className="stack-tight">
            <h3>{product.productName}</h3>
            {product.method === "recorded" && <p className="small muted">{t("setup.replay.recorded")}</p>}
            {product.months.length === 0 ? (
              <p className="small muted">{t("setup.replay.none")}</p>
            ) : (
              <table className="scenarios-table small">
                <thead>
                  <tr>
                    <th>{t("setup.replay.month")}</th>
                    <th className="num">{t("setup.replay.reported")}</th>
                    <th className="num">{t("setup.replay.replayed")}</th>
                    <th className="num">{t("setup.replay.difference")}</th>
                    <th>{t("setup.replay.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {product.months.map(
                    (month: Wire<ReplayMonth>): JSX.Element => (
                      <tr key={month.month}>
                        <td>{formatMonth(month.month, language)}</td>
                        <td className="num">{formatMoney(month.reported, language, 0)}</td>
                        <td className="num">{formatMoney(month.replayed, language, 0)}</td>
                        <td className="num">{formatPercent(month.share, language)}</td>
                        <td>{month.matches ? t("setup.replay.match") : <strong>{t("setup.replay.differs")}</strong>}</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            )}
          </div>
        ),
      )}
    </section>
  );
}

// ---------- The statements themselves (R10) ----------

const TABLE_MONTHS: number = 12;

function StatementsTable(props: { setup: Setup }): JSX.Element {
  const { t, language }: Text = useText();
  const allMonths: string[] = props.setup.upload?.months ?? [];
  const months: string[] = allMonths.slice(Math.max(0, allMonths.length - TABLE_MONTHS));
  const groups: { id: string | null; name: string }[] = [];
  for (const product of props.setup.products) {
    groups.push({ id: product.id, name: product.name });
  }
  groups.push({ id: null, name: t("setup.company") });
  return (
    <section className="panel stack-tight">
      <h2>{t("setup.table.title")}</h2>
      <div className="table-scroll">
        <table className="scenarios-table small statements-table">
          <thead>
            <tr>
              <th>{t("setup.table.line")}</th>
              {months.map(
                (month: string): JSX.Element => (
                  <th key={month} className="num">
                    {month}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {groups.map((group: { id: string | null; name: string }): JSX.Element[] => groupRows(group, months, props.setup.rows, t, language))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function groupRows(group: { id: string | null; name: string }, months: string[], rows: Wire<StatementRow[]>, t: Text["t"], language: Text["language"]): JSX.Element[] {
  const lines: StatementLine[] = linesOf(group.id, rows);
  const result: JSX.Element[] = [
    <tr key={`${group.name}-head`}>
      <th colSpan={months.length + 1}>{group.name}</th>
    </tr>,
  ];
  for (const line of lines) {
    result.push(
      <tr key={`${group.name}-${line}`}>
        <td>{t(`company.lines.${line}`)}</td>
        {months.map((month: string): JSX.Element => {
          const row: Wire<StatementRow> | undefined = rows.find((item: Wire<StatementRow>): boolean => item.month === month && item.productId === group.id && item.line === line);
          return (
            <td key={month} className="num" title={row?.cell}>
              {row === undefined ? "" : formatMoneyCompact(row.value, language)}
            </td>
          );
        })}
      </tr>,
    );
  }
  return result;
}

function linesOf(productId: string | null, rows: Wire<StatementRow[]>): StatementLine[] {
  const lines: StatementLine[] = [];
  for (const row of rows) {
    if (row.productId === productId && !lines.includes(row.line)) {
      lines.push(row.line);
    }
  }
  return lines;
}

function productLabel(productId: string | null, products: ProductName[], companyLabel: string): string {
  if (productId === null) {
    return companyLabel;
  }
  return products.find((product: ProductName): boolean => product.id === productId)?.name ?? productId;
}
