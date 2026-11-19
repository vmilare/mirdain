import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Assumption, AssumptionKey, Confidence, EvidenceType, Unit } from "../../../src/domain/assumption.ts";
import { RETENTION_TEMPLATE } from "../../../src/ledger/retention-template.ts";
import type { AppliedChange, GapClosure } from "../../../src/domain/missing.ts";
import type { AssumptionView, CaseView } from "../../../src/service/case-service.ts";
import type { AppliedFinding } from "../../../src/service/missing-service.ts";
import { applyGapToCase, closeGapWithNote, fetchCase } from "../api.ts";
import { formatDate, formatValue } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError, TextField } from "./AssumptionForm.tsx";
import { EVIDENCE_TYPES } from "./EvidenceForm.tsx";

// Closing a gap records an analysis (decision log, 2026-11-18): what the PM
// found, where it came from and, when it's about a number, the change to
// the case. These analyses are the sources the pitch (PRD 06) cites.

export interface ApplyFormProps {
  featureId: string;
  initiativeId: string;
  suggestionId: number;
  assumptionKey: AssumptionKey;
  userName: string;
  onDone: () => void;
  onCancel: () => void;
}

// "Apply to the case": the assumption's new values, in the model's units,
// starting from today's; what was found; where it came from. Saving makes a
// new revision with the finding as its evidence, and the model reruns.
export function ApplyForm(props: ApplyFormProps): JSX.Element {
  const { t }: Text = useText();
  const view: Loaded<Wire<CaseView>> = useLoader((): Promise<Wire<CaseView>> => fetchCase(props.initiativeId), `case:${props.initiativeId}`);
  const found: Wire<AssumptionView> | undefined = view.data?.assumptions.find(
    (item: Wire<AssumptionView>): boolean => item.assumption.key === props.assumptionKey,
  );
  const current: Wire<Assumption> | undefined = found?.assumption;
  if (view.data === null) {
    return <p className="muted small">{t("app.loading")}</p>;
  }
  if (current === undefined) {
    return <p className="error small">{t("brief.missing.noValueYet")}</p>;
  }
  return <ApplyFields form={props} current={current} />;
}

interface ApplyFieldsProps {
  form: ApplyFormProps;
  current: Wire<Assumption>;
}

function ApplyFields(props: ApplyFieldsProps): JSX.Element {
  const { t, language }: Text = useText();
  const now: Wire<Assumption>["current"] = props.current.current;
  const [pessimistic, setPessimistic]: State<string> = useState<string>(now.values.pessimistic);
  const [base, setBase]: State<string> = useState<string>(now.values.base);
  const [optimistic, setOptimistic]: State<string> = useState<string>(now.values.optimistic);
  const [confidence, setConfidence]: State<Confidence> = useState<Confidence>(now.confidence);
  const [finding, setFinding]: State<string> = useState<string>("");
  const [evidenceType, setEvidenceType]: State<EvidenceType> = useState<EvidenceType>("expert");
  const [source, setSource]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const found: Wire<AppliedFinding> = {
      values: { pessimistic: pessimistic, base: base, optimistic: optimistic },
      confidence: confidence,
      owner: props.form.userName,
      finding: finding,
      evidenceType: evidenceType,
      source: source,
    };
    try {
      await applyGapToCase(props.form.featureId, props.form.suggestionId, found);
      props.form.onDone();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <p className="small">
        {t("brief.missing.applyTo", {
          assumption: t(`assumption.label.${props.current.key}`),
          today: formatValue(now.values.base, props.current.unit, language),
        })}
      </p>
      <p className="small muted">{t("brief.missing.inModelUnits")}</p>
      <div className="row">
        <TextField label={t("assumption.pessimistic")} value={pessimistic} onChange={setPessimistic} />
        <TextField label={t("assumption.base")} value={base} onChange={setBase} />
        <TextField label={t("assumption.optimistic")} value={optimistic} onChange={setOptimistic} />
      </div>
      <FindingFields finding={finding} source={source} onFinding={setFinding} onSource={setSource} />
      <div className="row">
        <label>
          {t("brief.missing.evidenceType")}
          <select
            value={evidenceType}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void =>
              setEvidenceType(EVIDENCE_TYPES.find((item: EvidenceType): boolean => item === event.target.value) ?? "expert")
            }
          >
            {EVIDENCE_TYPES.map(
              (item: EvidenceType): JSX.Element => (
                <option key={item} value={item}>
                  {t(`evidenceType.${item}`)}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          {t("assumption.confidence")}
          <select value={confidence} onChange={(event: ChangeEvent<HTMLSelectElement>): void => setConfidence(confidenceOf(event.target.value))}>
            <option value="low">{t("confidence.low")}</option>
            <option value="medium">{t("confidence.medium")}</option>
            <option value="high">{t("confidence.high")}</option>
          </select>
        </label>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={finding.trim() === "" || source.trim() === ""}>
          {t("brief.missing.applySave")}
        </button>
        <button type="button" onClick={props.form.onCancel}>
          {t("brief.cancel")}
        </button>
      </div>
    </form>
  );
}

function confidenceOf(value: string): Confidence {
  if (value === "low" || value === "high") {
    return value;
  }
  return "medium";
}

export interface NoteFormProps {
  featureId: string;
  suggestionId: number;
  onDone: () => void;
  onCancel: () => void;
}

// "Close with a note": what was found, in words, when it isn't a number.
export function NoteForm(props: NoteFormProps): JSX.Element {
  const { t }: Text = useText();
  const [finding, setFinding]: State<string> = useState<string>("");
  const [source, setSource]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await closeGapWithNote(props.featureId, props.suggestionId, finding, source);
      props.onDone();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <FindingFields finding={finding} source={source} onFinding={setFinding} onSource={setSource} />
      {error !== "" && <p className="error small">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={finding.trim() === ""}>
          {t("brief.missing.noteSave")}
        </button>
        <button type="button" onClick={props.onCancel}>
          {t("brief.cancel")}
        </button>
      </div>
    </form>
  );
}

interface FindingFieldsProps {
  finding: string;
  source: string;
  onFinding: (value: string) => void;
  onSource: (value: string) => void;
}

function FindingFields(props: FindingFieldsProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <>
      <label>
        {t("brief.missing.finding")}
        <textarea
          rows={2}
          value={props.finding}
          placeholder={t("brief.missing.findingPlaceholder")}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => props.onFinding(event.target.value)}
        />
      </label>
      <label>
        {t("brief.missing.source")}
        <input
          value={props.source}
          placeholder={t("brief.missing.sourcePlaceholder")}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => props.onSource(event.target.value)}
        />
      </label>
    </>
  );
}

export interface AnalysisProps {
  closure: Wire<GapClosure>;
}

// A closed gap's analysis: what was found, the source, and the change to
// the case, with who and when.
export function Analysis(props: AnalysisProps): JSX.Element {
  const { t, language }: Text = useText();
  const closure: Wire<GapClosure> = props.closure;
  return (
    <div className="analysis small">
      <span>{closure.finding}</span>
      {closure.source !== "" && <span className="muted">{t("brief.missing.sourceLine", { source: closure.source })}</span>}
      {closure.applied !== null && <AppliedLine change={closure.applied} />}
      <span className="muted">
        {t(`brief.missing.closed.${closure.reason}`, { name: closure.closedBy, date: formatDate(closure.closedOn, language) })}
      </span>
    </div>
  );
}

interface AppliedLineProps {
  change: Wire<AppliedChange>;
}

// "Changed in the case: one-off security cost, base R$ 300,000 → R$ 280,000."
// The unit comes from the template, so money shows as money.
function AppliedLine(props: AppliedLineProps): JSX.Element {
  const { t, language }: Text = useText();
  const unit: Unit = RETENTION_TEMPLATE[props.change.key].unit;
  return (
    <span>
      {t("brief.missing.appliedLine", {
        assumption: t(`assumption.label.${props.change.key}`),
        before: formatValue(props.change.before.base, unit, language),
        after: formatValue(props.change.after.base, unit, language),
      })}
    </span>
  );
}
