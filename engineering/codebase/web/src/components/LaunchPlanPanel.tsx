import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Confidence } from "../../../src/domain/assumption.ts";
import type { LeverId } from "../../../src/domain/levers.ts";
import type { LaunchPlanRow, LaunchPlanView } from "../../../src/service/launch-plan-service.ts";
import { fetchLaunchPlan, setLaunchPlanValue } from "../api.ts";
import { formatDate } from "../format.ts";
import { formatLever } from "../lever-format.ts";
import { ANCHORS } from "../jump.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { PanelHead } from "./PanelHead.tsx";
import { fromTyped, isRate, toTyped } from "./RangeEditor.tsx";

// A new product's launch plan (PRD 08, R2): the values its levers take
// before it has any figures, each with a source and a confidence. Its
// launch case runs from zero against them. Shown on the product page and
// on the launch case's value drivers. The product team writes; Finance
// reads.

export interface LaunchPlanPanelProps {
  productId: string;
  // Something was saved: the screen around it reads again.
  onChanged: () => void;
}

const CONFIDENCES: Confidence[] = ["low", "medium", "high"];

export function LaunchPlanPanel(props: LaunchPlanPanelProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const loaded: Loaded<Wire<LaunchPlanView>> = useLoader((): Promise<Wire<LaunchPlanView>> => fetchLaunchPlan(props.productId), `launch-plan:${props.productId}:${round}`);

  function saved(): void {
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  const plan: Wire<LaunchPlanView> | null = loaded.data;
  return (
    <section className="panel stack-tight" id={ANCHORS.launchPlan}>
      <PanelHead eyebrow={t("launchPlan.eyebrow")} title={t("launchPlan.title")} lead={t("launchPlan.lead")} />
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {plan !== null && (
        <p className={plan.missing.length > 0 ? "warning small" : "small muted"}>
          {plan.missing.length > 0 ? t("launchPlan.missing", { count: plan.missing.length }) : t("launchPlan.complete")}
        </p>
      )}
      {plan !== null && (
        <table className="lines-table launch-plan">
          <thead>
            <tr>
              <th>{t("launchPlan.column.lever")}</th>
              <th>{t("launchPlan.column.value")}</th>
              <th>{t("launchPlan.column.source")}</th>
              <th>{t("launchPlan.column.confidence")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {plan.rows.map(
              (row: Wire<LaunchPlanRow>): JSX.Element => (
                <PlanRow key={row.lever} productId={props.productId} row={row} onSaved={saved} />
              ),
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}

interface PlanRowProps {
  productId: string;
  row: Wire<LaunchPlanRow>;
  onSaved: () => void;
}

function PlanRow(props: PlanRowProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [open, setOpen]: State<boolean> = useState<boolean>(false);
  const row: Wire<LaunchPlanRow> = props.row;
  const lever: LeverId = row.lever;
  const current: Wire<LaunchPlanRow>["current"] = row.current;
  if (open) {
    return (
      <tr>
        <td colSpan={5}>
          <PlanForm productId={props.productId} row={row} onClose={(): void => setOpen(false)} onSaved={props.onSaved} />
        </td>
      </tr>
    );
  }
  return (
    <tr>
      <td>{t(`lever.name.${lever}`)}</td>
      <td>{current === null ? <span className="muted">{t("launchPlan.empty")}</span> : formatLever(current.value, lever, language)}</td>
      <td className="small">
        {current !== null && (
          <>
            {current.source}
            <br />
            <span className="muted">{t("launchPlan.entered", { name: current.enteredBy, date: formatDate(current.enteredOn, language) })}</span>
          </>
        )}
      </td>
      <td className="small">{current === null ? "" : t(`confidence.${current.confidence}`)}</td>
      <td>
        {canEdit && (
          <button type="button" className="link-button small" onClick={(): void => setOpen(true)}>
            {current === null ? t("launchPlan.enter") : t("launchPlan.edit")}
          </button>
        )}
      </td>
    </tr>
  );
}

interface PlanFormProps {
  productId: string;
  row: Wire<LaunchPlanRow>;
  onClose: () => void;
  onSaved: () => void;
}

function PlanForm(props: PlanFormProps): JSX.Element {
  const { t }: Text = useText();
  const current: Wire<LaunchPlanRow>["current"] = props.row.current;
  const [value, setValue]: State<string> = useState<string>(current === null ? "" : toTyped(current.value, props.row.unit));
  const [source, setSource]: State<string> = useState<string>(current?.source ?? "");
  const [confidence, setConfidence]: State<Confidence> = useState<Confidence>(current?.confidence ?? "low");
  const [error, setError]: State<string> = useState<string>("");
  const [busy, setBusy]: State<boolean> = useState<boolean>(false);

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const typed: string | null = fromTyped(value, props.row.unit);
    if (typed === null) {
      setError(t("launchPlan.notNumber"));
      return;
    }
    setBusy(true);
    try {
      await setLaunchPlanValue(props.productId, props.row.lever, typed, source, confidence);
      props.onClose();
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
      setBusy(false);
    }
  }

  return (
    <form className="form lines-form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void save(event)}>
      <strong>{t(`lever.name.${props.row.lever}`)}</strong>
      <div className="row">
        <label>
          {t("launchPlan.column.value")}
          <span className="with-suffix">
            <input inputMode="decimal" value={value} onChange={(event: ChangeEvent<HTMLInputElement>): void => setValue(event.target.value)} />
            {isRate(props.row.unit) ? "%" : ""}
          </span>
        </label>
        <label>
          {t("launchPlan.column.confidence")}
          <select value={confidence} onChange={(event: ChangeEvent<HTMLSelectElement>): void => setConfidence(confidenceOf(event.target.value))}>
            {CONFIDENCES.map(
              (level: Confidence): JSX.Element => (
                <option key={level} value={level}>
                  {t(`confidence.${level}`)}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
      <label>
        {t("launchPlan.column.source")}
        <input value={source} placeholder={t("launchPlan.sourceHint")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setSource(event.target.value)} />
      </label>
      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {t("launchPlan.save")}
        </button>
        <button type="button" onClick={props.onClose}>
          {t("launchPlan.cancel")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}

// The select only offers the three levels; anything else falls back to low.
function confidenceOf(text: string): Confidence {
  const found: Confidence | undefined = CONFIDENCES.find((level: Confidence): boolean => level === text);
  return found ?? "low";
}
