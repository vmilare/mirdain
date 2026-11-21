import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { BarInForce, FeatureBar } from "../../../src/domain/bar.ts";
import type { AnswerWithHistory } from "../../../src/domain/brief.ts";
import type { CaseResults } from "../../../src/service/case-service.ts";
import { fetchFeatureBar, fetchResults, setBarEstimate } from "../api.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { ANCHORS } from "../jump.ts";
import { AnswerField } from "./AnswerField.tsx";
import { describeError } from "./form-helpers.tsx";

// The bar (PRD 03, R10, as revised on 2026-11-18): the payback every
// feature's case is judged against, set for the company by the Head of
// Product. The model says whether the case meets it; if it doesn't, the PM
// says why it's still worth doing. Nobody approves anything: every action
// stays with the product team, and Finance reads.

export interface BarPanelProps {
  featureId: string;
  initiativeId: string;
  justification: Wire<AnswerWithHistory>;
  // The brief's refresh counter (BriefScreen.tsx).
  round: number;
  onChanged: () => void;
}

export function BarPanel(props: BarPanelProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const loaded: Loaded<Wire<FeatureBar>> = useLoader(
    (): Promise<Wire<FeatureBar>> => fetchFeatureBar(props.featureId),
    `bar:${props.featureId}:${props.round}`,
  );
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const bar: Wire<FeatureBar> = loaded.data;

  return (
    <div className="answer bar" id={ANCHORS.bar}>
      <span className="field">
        <span>{t("brief.q.bar")}</span>
      </span>
      <BarStatement inForce={bar.inForce} />
      <p className="small muted">{t("brief.bar.countsFrom")}</p>
      {canEdit && bar.company === null && <EstimateForm featureId={props.featureId} onSaved={props.onChanged} />}
      <Verdict initiativeId={props.initiativeId} round={props.round} />
      <AnswerField featureId={props.featureId} question="justification" answer={props.justification} onSaved={props.onChanged} />
    </div>
  );
}

interface BarStatementProps {
  inForce: Wire<BarInForce>;
}

// One sentence: the bar in force and where it comes from. Color is never the
// only signal: the source is always written.
function BarStatement(props: BarStatementProps): JSX.Element {
  const { t, language }: Text = useText();
  const date: string = props.inForce.setOn === null ? "" : formatDate(props.inForce.setOn, language);
  return (
    <p>
      <strong>{t("brief.bar.value", { months: props.inForce.paybackMonths })}</strong>{" "}
      <span className="chip source-chip">{t(`brief.bar.source.${props.inForce.source}`, { name: props.inForce.setBy ?? "", date: date })}</span>
    </p>
  );
}

interface VerdictProps {
  initiativeId: string;
  round: number;
}

// What the model says: does the base scenario pay back within the bar?
// Computed content, so it's plain. A case that can't run yet says nothing.
function Verdict(props: VerdictProps): JSX.Element | null {
  const { t }: Text = useText();
  const results: Loaded<Wire<CaseResults>> = useLoader(
    (): Promise<Wire<CaseResults>> => fetchResults(props.initiativeId),
    `results:${props.initiativeId}:${props.round}`,
  );
  if (results.data === null) {
    return null;
  }
  const bar: number = results.data.targetPaybackMonth;
  const payback: number | null = results.data.scenarios.base.paybackMonth;
  if (payback === null) {
    return <p className="warning small">{t("brief.bar.neverPays")}</p>;
  }
  if (payback <= bar) {
    return <p className="small">{t("brief.bar.meets", { month: payback })}</p>;
  }
  return <p className="warning small">{t("brief.bar.misses", { month: payback, late: payback - bar })}</p>;
}

interface EstimateFormProps {
  featureId: string;
  onSaved: () => void;
}

// Before the company has a bar, the PM's own number, labelled "my estimate"
// (PRD 03, R3).
function EstimateForm(props: EstimateFormProps): JSX.Element {
  const { t }: Text = useText();
  const [months, setMonths]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await setBarEstimate(props.featureId, Number(months));
      setMonths("");
      setError("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <form className="form-row-inline" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <label className="field">
        <span>{t("brief.bar.myEstimate")}</span>
        <input
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={months}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setMonths(event.target.value)}
        />
      </label>
      <button type="submit" disabled={months === ""}>
        {t("brief.bar.saveEstimate")}
      </button>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}
