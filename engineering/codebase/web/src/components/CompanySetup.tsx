import { useRef, useState } from "react";
import type { ChangeEvent, JSX, RefObject } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { ProductName } from "../../../src/io/statements-excel.ts";
import { statementOf } from "../../../src/model/company/statements.ts";
import type { Derived, ProductProfile, ReplayMonth, StatementIssue, StatementKind, StatementRow } from "../../../src/model/company/statements.ts";
import { decimalFromString } from "../../../src/model/decimal.ts";
import type { CompanySetupView, ProductReplay } from "../../../src/service/company-setup-service.ts";
import { fetchCompanySetup, signCompanyProfile, statementsTemplateUrl, uploadCompanyStatements } from "../api.ts";
import { LinesQueue } from "./ProductLinesPanel.tsx";
import { formatDate, formatMoney, formatMoneyCompact, formatMonth, formatPercent } from "../format.ts";
import { messageOf, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { CompanyGoalsStep } from "./CompanyGoalsStep.tsx";
import { StepHeading } from "./SetupStepHeading.tsx";

// Company › Company setup (PRD 02), led by Finance: where the company's
// real numbers come in. Five steps, in order (founder's review,
// 2026-12-03): (1) upload the past statements (R3); (2) the app's checks
// (R5), each shown passed or not; (3) what the cases take from the
// company: the profile with each figure's cells (R4), and whether the
// model reproduces each product's revenue (R6); (4) Finance signs it (R7);
// (5) the company's goals (R2, 2026-12-04, in CompanyGoalsStep.tsx).
// Every Company page and every feature's case reads what's signed here.
// The statements themselves are read in Company › Financial statements.

type Setup = Wire<CompanySetupView>;

export interface CompanySetupProps {
  user: Wire<User>;
  companyName: string | null;
}

export function CompanySetup(props: CompanySetupProps): JSX.Element {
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
          <h1>{t("nav.section.company.setup")}</h1>
          <p className="muted">{t("setup.purpose", { app: APP_NAME })}</p>
          <ProfileStatus setup={setup} />
        </div>
      </div>
      <LinesQueue canDecide={props.user.role === "finance"} products={setup.products} />
      <UploadPanel setup={setup} user={props.user} onChanged={setFresh} />
      {setup.upload !== null && (
        <>
          <ChecksPanel setup={setup} />
          <ProfilePanel setup={setup} />
          <SignPanel setup={setup} user={props.user} onChanged={setFresh} />
        </>
      )}
      <CompanyGoalsStep number={5} user={props.user} />
    </div>
  );
}

function ProfileStatus(props: { setup: Setup }): JSX.Element {
  const { t, language }: Text = useText();
  const signed: Setup["signed"] = props.setup.signed;
  if (signed === null) {
    return <p className="notice small">{t("setup.status.standard")}</p>;
  }
  const values: { name: string; date: string } = { name: signed.signedBy, date: formatDate(signed.signedOn, language) };
  if (props.setup.signedIsLatest) {
    return <p className="small">{t("setup.status.signed", values)}</p>;
  }
  return <p className="notice small">{t("setup.status.signedOlder", values)}</p>;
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
      <StepHeading number={1} title={t("setup.upload.title")} sub={t("setup.upload.sub")} state={upload === null ? t("setup.state.toDo") : t("setup.state.done")} done={upload !== null} />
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

// The checks, each shown passed or not, so Finance sees what was checked
// and not only what failed. The balance sheet and cash flow checks apply
// only when the file has those sheets.
type CheckName = "complete" | "signs" | "balance" | "cashFlow" | "taxRate";

const CHECKS: { name: CheckName; kind: StatementIssue["kind"] }[] = [
  { name: "complete", kind: "missing" },
  { name: "signs", kind: "negative" },
  { name: "balance", kind: "balance-sheet-off" },
  { name: "cashFlow", kind: "cash-flow-tie" },
  { name: "taxRate", kind: "tax-rate-outlier" },
];

function ChecksPanel(props: { setup: Setup }): JSX.Element {
  const { t }: Text = useText();
  const issues: Wire<StatementIssue[]> = props.setup.issues;
  return (
    <section className="panel stack-tight">
      <StepHeading
        number={2}
        title={t("setup.checks.title")}
        sub={t("setup.checks.sub")}
        state={issues.length === 0 ? t("setup.state.allPass") : t("setup.state.toLookAt", { count: issues.length })}
        done={issues.length === 0}
      />
      <ul className="list-plain setup-checks">
        {CHECKS.map(
          (check: { name: CheckName; kind: StatementIssue["kind"] }): JSX.Element => (
            <CheckRow key={check.name} name={check.name} applies={checkApplies(check.name, props.setup)} issues={issues.filter((issue: Wire<StatementIssue>): boolean => issue.kind === check.kind)} setup={props.setup} />
          ),
        )}
      </ul>
    </section>
  );
}

function CheckRow(props: { name: CheckName; applies: boolean; issues: Wire<StatementIssue[]>; setup: Setup }): JSX.Element {
  const { t }: Text = useText();
  let mark: string = "✓";
  let state: string = "pass";
  if (!props.applies) {
    mark = "–";
    state = "skipped";
  } else if (props.issues.length > 0) {
    mark = "!";
    state = "fail";
  }
  return (
    <li className={`setup-check ${state}`}>
      <span className="setup-check-mark" aria-hidden="true">
        {mark}
      </span>
      <div className="stack-tight">
        <span>
          {t(`setup.checks.names.${props.name}`)}
          {!props.applies && <span className="small muted"> · {t("setup.checks.notInFile")}</span>}
        </span>
        {props.issues.map(
          (issue: Wire<StatementIssue>, index: number): JSX.Element => (
            <span key={index} className="small">
              <IssueText issue={issue} products={props.setup.products} />
              {outsideProfile(issue, props.setup) && <span className="muted"> {t("setup.checks.outsideProfile")}</span>}
            </span>
          ),
        )}
      </div>
    </li>
  );
}

// The balance sheet check needs balance sheet lines besides cash (which
// every file has); the cash flow check needs the cash flow sheet.
function checkApplies(name: CheckName, setup: Setup): boolean {
  if (name !== "balance" && name !== "cashFlow") {
    return true;
  }
  const wanted: StatementKind = name === "balance" ? "balance" : "cashFlow";
  return setup.rows.some((row: Wire<StatementRow>): boolean => row.line !== "cashAtMonthEnd" && statementOf(row.line) === wanted);
}

// An issue in a month the profile doesn't read can't change its figures.
// Months are "YYYY-MM", so text order is month order.
function outsideProfile(issue: Wire<StatementIssue>, setup: Setup): boolean {
  const from: string | null = setup.proposed?.fromMonth ?? null;
  return from !== null && issue.month < from;
}

function IssueText(props: { issue: Wire<StatementIssue>; products: ProductName[] }): JSX.Element {
  const { t, language }: Text = useText();
  const issue: Wire<StatementIssue> = props.issue;
  const month: string = formatMonth(issue.month, language);
  const product: string = "productId" in issue ? productLabel(issue.productId, props.products, t("setup.company")) : t("setup.company");
  if (issue.kind === "missing") {
    return <>{t("setup.checks.missing", { month: month, product: product, line: t(`company.lines.${issue.line}`) })}</>;
  }
  if (issue.kind === "negative") {
    return <>{t("setup.checks.negative", { month: month, product: product, line: t(`company.lines.${issue.line}`), cell: issue.cell })}</>;
  }
  if (issue.kind === "balance-sheet-off") {
    return <>{t("setup.checks.balanceSheetOff", { month: month, assets: formatMoney(issue.assets, language, 2), other: formatMoney(issue.liabilitiesAndEquity, language, 2), difference: formatMoney(issue.difference, language, 2) })}</>;
  }
  if (issue.kind === "cash-flow-tie") {
    return <>{t("setup.checks.cashFlowTie", { month: month, cashFlow: formatMoney(issue.fromCashFlow, language, 2), balance: formatMoney(issue.fromBalanceSheet, language, 2), difference: formatMoney(issue.difference, language, 2) })}</>;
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
  // Why the statements give no figure, when they can't: the default stays.
  whenMissing: string;
}

function ProfilePanel(props: { setup: Setup }): JSX.Element {
  const { t, language }: Text = useText();
  const proposed: Setup["proposed"] = props.setup.proposed;
  if (proposed === null) {
    return <></>;
  }
  const lines: ProfileLine[] = profileLines(props.setup, t("setup.company"), t);
  return (
    <section className="panel stack-tight">
      <StepHeading
        number={3}
        title={t("setup.profile.title")}
        sub={t("setup.profile.sub", { from: formatMonth(proposed.fromMonth ?? "", language), to: formatMonth(proposed.toMonth ?? "", language) })}
        state={props.setup.signedIsLatest ? t("setup.state.done") : t("setup.state.toReview")}
        done={props.setup.signedIsLatest}
      />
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
                <td className="small muted">{line.derived === null ? line.whenMissing : cellsText(line.derived.cells, t)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      <ReplaySummary setup={props.setup} />
    </section>
  );
}

function SignPanel(props: ChangingProps): JSX.Element {
  const { t }: Text = useText();
  const [error, setError]: State<string> = useState<string>("");
  if (props.setup.proposed === null) {
    return <></>;
  }

  function sign(): void {
    setError("");
    signCompanyProfile()
      .then((setup: Setup): void => props.onChanged(setup))
      .catch((caught: unknown): void => setError(messageOf(caught)));
  }

  return (
    <section className="panel stack-tight">
      <StepHeading
        number={4}
        title={t("setup.sign.title")}
        sub={t("setup.sign.sub")}
        state={props.setup.signedIsLatest ? t("setup.state.signed") : t("setup.state.toSign")}
        done={props.setup.signedIsLatest}
      />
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
    lines.push({ key: `${product.productId}-tax`, label: t("setup.profile.revenueTaxRate", { product: name }), derived: productDerived(product, "tax"), standard: setup.standard.revenueTaxRate, money: false, whenMissing: "" });
    lines.push({ key: `${product.productId}-fixed`, label: t("setup.profile.fixedCosts", { product: name }), derived: productDerived(product, "fixed"), standard: setup.standard.fixedCostsPerMonth, money: true, whenMissing: "" });
  }
  lines.push({ key: "income-tax", label: t("setup.profile.incomeTax"), derived: proposed.incomeTaxRate, standard: setup.standard.incomeTaxRate, money: false, whenMissing: t("setup.profile.noProfit") });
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

// Does the model reproduce each product's revenue from its own figures?
// One line per product; the months are there on demand.
function ReplaySummary(props: { setup: Setup }): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="stack-tight">
      <h3>{t("setup.replay.title")}</h3>
      <p className="small muted">{t("setup.replay.sub")}</p>
      <ul className="list-plain setup-checks">
        {props.setup.replay.map(
          (product: Wire<ProductReplay>): JSX.Element => (
            <ReplayLine key={product.productId} product={product} />
          ),
        )}
      </ul>
    </div>
  );
}

function ReplayLine(props: { product: Wire<ProductReplay> }): JSX.Element {
  const { t, language }: Text = useText();
  const product: Wire<ProductReplay> = props.product;
  if (product.method === "recorded" || product.months.length === 0) {
    return (
      <li className="setup-check skipped">
        <span className="setup-check-mark" aria-hidden="true">
          –
        </span>
        <span>
          <strong>{product.productName}</strong> <span className="small muted">· {t("setup.replay.notChecked")}</span>
        </span>
      </li>
    );
  }
  const matching: number = product.months.filter((month: Wire<ReplayMonth>): boolean => month.matches).length;
  const largest: Wire<ReplayMonth> | null = largestGap(product.months);
  const allMatch: boolean = matching === product.months.length;
  return (
    <li className={allMatch ? "setup-check pass" : "setup-check fail"}>
      <span className="setup-check-mark" aria-hidden="true">
        {allMatch ? "✓" : "!"}
      </span>
      <div className="stack-tight">
        <span>
          <strong>{product.productName}</strong>{" "}
          {t("setup.replay.summary", { matching: matching, months: product.months.length, gap: formatPercent(largest?.share ?? "0", language), month: formatMonth(largest?.month ?? "", language) })}
        </span>
        <details>
          <summary className="small">{t("setup.replay.showMonths")}</summary>
          <ReplayTable months={product.months} />
        </details>
      </div>
    </li>
  );
}

// The month whose replay is furthest from the statements, either way.
function largestGap(months: Wire<ReplayMonth[]>): Wire<ReplayMonth> | null {
  let largest: Wire<ReplayMonth> | null = null;
  for (const month of months) {
    if (largest === null || decimalFromString(month.share).abs().greaterThan(decimalFromString(largest.share).abs())) {
      largest = month;
    }
  }
  return largest;
}

function ReplayTable(props: { months: Wire<ReplayMonth[]> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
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
        {props.months.map(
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
  );
}

function productLabel(productId: string | null, products: ProductName[], companyLabel: string): string {
  if (productId === null) {
    return companyLabel;
  }
  return products.find((product: ProductName): boolean => product.id === productId)?.name ?? productId;
}
