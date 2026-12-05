import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { PnlLine } from "../../../src/domain/pnl-lines.ts";
import type { ProductLine } from "../../../src/model/company/statements.ts";
import type { ProductLines } from "../../../src/service/pnl-line-service.ts";
import { acceptLine, declineLine, fetchAllLines, fetchProductLines, proposeLine } from "../api.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// A product's P&L lines (founder, 2026-12-04): the five standard ones, and
// the product's own, each under its type. The product team proposes a
// line; Finance accepts or declines it, since the lines are the company's
// chart of accounts. An accepted line joins the statements template under
// this product, and the statements and the pro forma show it.

const CATEGORIES: ProductLine[] = ["grossRevenue", "revenueTaxes", "costToServe", "acquisitionCost", "fixedCosts"];

export interface ProductLinesPanelProps {
  productId: string;
}

export function ProductLinesPanel(props: ProductLinesPanelProps): JSX.Element {
  const { t }: Text = useText();
  // Finance is the only role that can't edit: it decides on lines instead.
  const canPropose: boolean = useCanEdit();
  const [round, setRound]: State<number> = useState<number>(0);
  const [adding, setAdding]: State<boolean> = useState<boolean>(false);
  const loaded: Loaded<Wire<ProductLines>> = useLoader((): Promise<Wire<ProductLines>> => fetchProductLines(props.productId), `lines:${props.productId}:${round}`);

  function changed(): void {
    setAdding(false);
    setRound((previous: number): number => previous + 1);
  }

  return (
    <section className="panel stack-tight">
      <div className="section-head">
        <div>
          <h2>{t("pnlLines.title")}</h2>
          <p className="small muted">{t(canPropose ? "pnlLines.sub" : "pnlLines.subFinance")}</p>
        </div>
        {canPropose && !adding && (
          <button type="button" onClick={(): void => setAdding(true)}>
            {t("pnlLines.propose")}
          </button>
        )}
      </div>
      {adding && <ProposeForm productId={props.productId} onDone={changed} onCancel={(): void => setAdding(false)} />}
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {loaded.data !== null && <LinesTable lines={loaded.data} canDecide={!canPropose} onChanged={changed} />}
    </section>
  );
}

// Company setup, for Finance: every line waiting, across products. Shown
// only when there's one, so the setup page stays as it was otherwise.
export function LinesQueue(props: { canDecide: boolean; products: { id: string; name: string }[] }): JSX.Element | null {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const loaded: Loaded<Wire<PnlLine[]>> = useLoader((): Promise<Wire<PnlLine[]>> => fetchAllLines(), `all-lines:${round}`);
  const waiting: Wire<PnlLine>[] = (loaded.data ?? []).filter((line: Wire<PnlLine>): boolean => line.status === "proposed");
  if (waiting.length === 0) {
    return null;
  }
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("pnlLines.queueTitle", { count: waiting.length })}</h2>
        <p className="small muted">{t("pnlLines.queueSub")}</p>
      </div>
      <table className="lines-table">
        <tbody>
          {waiting.map(
            (line: Wire<PnlLine>): JSX.Element => (
              <OwnLineRow
                key={line.id}
                line={line}
                productName={productName(props.products, line.productId)}
                canDecide={props.canDecide}
                onChanged={(): void => setRound((previous: number): number => previous + 1)}
              />
            ),
          )}
        </tbody>
      </table>
    </section>
  );
}

function productName(products: { id: string; name: string }[], productId: string): string {
  return products.find((item: { id: string; name: string }): boolean => item.id === productId)?.name ?? productId;
}

function LinesTable(props: { lines: Wire<ProductLines>; canDecide: boolean; onChanged: () => void }): JSX.Element {
  const { t }: Text = useText();
  return (
    <table className="lines-table">
      <thead>
        <tr>
          <th>{t("pnlLines.line")}</th>
          <th>{t("pnlLines.status")}</th>
        </tr>
      </thead>
      <tbody>
        {CATEGORIES.map(
          (category: ProductLine): JSX.Element => (
            <CategoryRows key={category} category={category} own={props.lines.own.filter((line: Wire<PnlLine>): boolean => line.category === category)} canDecide={props.canDecide} onChanged={props.onChanged} />
          ),
        )}
      </tbody>
    </table>
  );
}

function CategoryRows(props: { category: ProductLine; own: Wire<PnlLine>[]; canDecide: boolean; onChanged: () => void }): JSX.Element {
  const { t }: Text = useText();
  return (
    <>
      <tr className="lines-standard">
        <td>{t(`company.lines.${props.category}`)}</td>
        <td className="small muted">{t("pnlLines.standard")}</td>
      </tr>
      {props.own.map(
        (line: Wire<PnlLine>): JSX.Element => (
          <OwnLineRow key={line.id} line={line} productName={null} canDecide={props.canDecide} onChanged={props.onChanged} />
        ),
      )}
    </>
  );
}

// productName: shown in Finance's queue, where lines of every product mix.
function OwnLineRow(props: { line: Wire<PnlLine>; productName: string | null; canDecide: boolean; onChanged: () => void }): JSX.Element {
  const { t, language }: Text = useText();
  const [declining, setDeclining]: State<boolean> = useState<boolean>(false);
  const [note, setNote]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const line: Wire<PnlLine> = props.line;

  function decide(work: Promise<Wire<ProductLines>>): void {
    work.then((): void => props.onChanged()).catch((caught: unknown): void => setError(describeError(caught)));
  }

  return (
    <tr className="lines-own">
      <td>
        <strong>{line.name}</strong>
        <span className="small muted"> · {t(`company.lines.${line.category}`)}{props.productName === null ? "" : ` · ${props.productName}`}</span>
        <div className="small muted">{t("pnlLines.proposed", { name: line.proposedBy, date: formatDate(line.proposedOn, language), reason: line.reason })}</div>
        {line.status === "declined" && line.note !== null && <div className="small">{t("pnlLines.declinedNote", { name: line.decidedBy ?? "", note: line.note })}</div>}
        {declining && (
          <div className="stack-tight">
            <label className="small">
              {t("pnlLines.declineWhy")}
              <input value={note} onChange={(event: ChangeEvent<HTMLInputElement>): void => setNote(event.target.value)} />
            </label>
            <div className="actions">
              <button type="button" disabled={note.trim() === ""} onClick={(): void => decide(declineLine(line.id, note))}>
                {t("pnlLines.decline")}
              </button>
              <button type="button" onClick={(): void => setDeclining(false)}>
                {t("pnlLines.cancel")}
              </button>
            </div>
          </div>
        )}
        {error !== "" && <p className="error small">{error}</p>}
      </td>
      <td>
        <span className={`chip line-${line.status}`}>{t(`pnlLines.statuses.${line.status}`)}</span>
        {props.canDecide && line.status === "proposed" && !declining && (
          <div className="actions">
            <button type="button" className="primary" onClick={(): void => decide(acceptLine(line.id))}>
              {t("pnlLines.accept")}
            </button>
            <button type="button" onClick={(): void => setDeclining(true)}>
              {t("pnlLines.decline")}
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

function ProposeForm(props: { productId: string; onDone: () => void; onCancel: () => void }): JSX.Element {
  const { t }: Text = useText();
  const [name, setName]: State<string> = useState<string>("");
  const [category, setCategory]: State<ProductLine> = useState<ProductLine>("grossRevenue");
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    proposeLine(props.productId, { name: name, category: category, reason: reason })
      .then((): void => props.onDone())
      .catch((caught: unknown): void => setError(describeError(caught)));
  }

  return (
    <form className="stack-tight lines-form" onSubmit={submit}>
      <label>
        {t("pnlLines.name")}
        <input value={name} placeholder={t("pnlLines.namePlaceholder")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
      </label>
      <label>
        {t("pnlLines.type")}
        <select value={category} onChange={(event: ChangeEvent<HTMLSelectElement>): void => setCategory(categoryOf(event.target.value))}>
          {CATEGORIES.map(
            (item: ProductLine): JSX.Element => (
              <option key={item} value={item}>
                {t(`company.lines.${item}`)}
              </option>
            ),
          )}
        </select>
        <span className="small muted">{t("pnlLines.typeHint")}</span>
      </label>
      <label>
        {t("pnlLines.reason")}
        <input value={reason} placeholder={t("pnlLines.reasonPlaceholder")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setReason(event.target.value)} />
      </label>
      <div className="actions">
        <button type="submit" className="primary" disabled={name.trim().length < 2 || reason.trim() === ""}>
          {t("pnlLines.send")}
        </button>
        <button type="button" onClick={props.onCancel}>
          {t("pnlLines.cancel")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}

// The select only offers the five types; anything else falls back to revenue.
function categoryOf(value: string): ProductLine {
  const found: ProductLine | undefined = CATEGORIES.find((item: ProductLine): boolean => item === value);
  return found ?? "grossRevenue";
}
