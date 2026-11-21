import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import { isMove } from "../../../src/domain/journey.ts";
import type { Decision, DecisionEntry } from "../../../src/domain/journey.ts";
import type { ImplementationStep } from "../../../src/domain/portfolio.ts";
import type { SuggestionPayload } from "../../../src/domain/suggestion.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { reopenStep } from "../api.ts";
import { RETENTION_TEMPLATE } from "../../../src/ledger/retention-template.ts";
import { formatDate, formatValue } from "../format.ts";
import { formatLever } from "../lever-format.ts";
import type { Language } from "../i18n.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text, Translate } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// The decision record of one step (decision log, 2026-11-20): every choice
// made in it, with who and when, oldest first. Open on a finished step,
// folded on the current one, where the screen itself shows the same things.

export interface DecisionRecordProps {
  step: ImplementationStep;
  // Every decision of the feature; this panel shows its step's.
  decisions: Wire<DecisionEntry>[];
  open: boolean;
}

export function DecisionRecord(props: DecisionRecordProps): JSX.Element {
  const { t }: Text = useText();
  const mine: Wire<DecisionEntry>[] = props.decisions.filter((entry: Wire<DecisionEntry>): boolean => entry.step === props.step);
  // Dates have no time of day, so the step's choices and its moves are
  // listed apart; each list is in the order things happened.
  const choices: Wire<DecisionEntry>[] = mine.filter((entry: Wire<DecisionEntry>): boolean => !isMove(entry.decision));
  const moves: Wire<DecisionEntry>[] = mine.filter((entry: Wire<DecisionEntry>): boolean => isMove(entry.decision));
  return (
    <details className="panel decision-record" open={props.open}>
      <summary>
        <span className="decision-record-title">{t("journey.record.title")}</span>
        <span className="small muted">{t("journey.record.count", { count: mine.length })}</span>
      </summary>
      {mine.length === 0 && <p className="muted small">{t("journey.record.empty")}</p>}
      {choices.length > 0 && <DecisionList title={t("journey.record.choices")} entries={choices} />}
      {moves.length > 0 && <DecisionList title={t("journey.record.moves")} entries={moves} />}
    </details>
  );
}

interface DecisionListProps {
  title: string;
  entries: Wire<DecisionEntry>[];
}

function DecisionList(props: DecisionListProps): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <div className="decision-group">
      <h3 className="eyebrow">{props.title}</h3>
      <ol className="list-plain decision-list">
        {props.entries.map(
          (entry: Wire<DecisionEntry>, index: number): JSX.Element => (
            <li key={index} className={`decision is-${markOf(entry.decision)}`}>
              <span className="decision-mark" aria-hidden="true">
                {MARKS[markOf(entry.decision)]}
              </span>
              <div>
                <DecisionText decision={entry.decision} t={t} language={language} />
                <p className="small muted">{t("journey.record.signed", { name: entry.decidedBy, date: formatDate(entry.decidedOn, language) })}</p>
              </div>
            </li>
          ),
        )}
      </ol>
    </div>
  );
}

// How each decision is marked. The mark only repeats what the text says
// (appearance rule 4), so it's hidden from screen readers.
type Mark = "accepted" | "rejected" | "forward" | "back" | "plain";

const MARKS: Record<Mark, string> = { accepted: "✓", rejected: "✗", forward: "→", back: "←", plain: "•" };

function markOf(decision: Wire<Decision>): Mark {
  switch (decision.kind) {
    case "suggestion":
      return decision.status === "accepted" ? "accepted" : "rejected";
    case "continued":
      return "forward";
    case "reopened":
      return "back";
    case "proposed":
    case "answer":
    case "bar":
    case "gap-closed":
    case "kept":
      return "plain";
  }
}

interface DecisionTextProps {
  decision: Wire<Decision>;
  t: Translate;
  language: Language;
}

function DecisionText(props: DecisionTextProps): JSX.Element {
  const t: Translate = props.t;
  const decision: Wire<Decision> = props.decision;
  switch (decision.kind) {
    case "proposed":
      return <p>{t("journey.record.proposed", { name: decision.name })}</p>;
    case "continued":
      return <p>{t("journey.record.continued", { step: t(`status.step.${decision.to}`) })}</p>;
    case "reopened":
      return (
        <>
          <p>{t("journey.record.reopened", { step: t(`status.step.${decision.from}`) })}</p>
          {decision.reason !== null && <blockquote className="decision-quote">{decision.reason}</blockquote>}
        </>
      );
    case "answer":
      return (
        <>
          <p className="decision-label">{t(`brief.q.${decision.question}`)}</p>
          <blockquote className="decision-quote">{decision.text}</blockquote>
          {decision.earlierVersions > 0 && <p className="small muted">{t("journey.record.earlierVersions", { count: decision.earlierVersions })}</p>}
        </>
      );
    case "bar":
      return (
        <p>
          {t("journey.record.bar", { months: decision.paybackMonths })}
          <span className="muted"> · {t(decision.source === "company" ? "journey.record.barCompany" : "journey.record.barEstimate")}</span>
        </p>
      );
    case "suggestion":
      return <SuggestionText status={decision.status} payload={decision.payload} t={t} language={props.language} />;
    case "gap-closed":
      return (
        <>
          <p>{t("journey.record.gapClosed", { title: decision.title })}</p>
          {decision.finding !== "" && <blockquote className="decision-quote">{decision.finding}</blockquote>}
        </>
      );
    case "kept":
      return (
        <>
          <p>
            {t("journey.record.kept", {
              assumption: t(`assumption.label.${decision.key}`),
              value: formatValue(decision.base, RETENTION_TEMPLATE[decision.key].unit, props.language),
            })}
          </p>
          <blockquote className="decision-quote">{decision.reason}</blockquote>
        </>
      );
  }
}

interface SuggestionTextProps {
  status: "accepted" | "rejected";
  payload: Wire<SuggestionPayload>;
  t: Translate;
  language: Language;
}

// "Accepted range for Monthly retention: 97.50% to 99.00%", and its source
// or reason below.
function SuggestionText(props: SuggestionTextProps): JSX.Element {
  const t: Translate = props.t;
  const verb: string = t(props.status === "accepted" ? "journey.record.accepted" : "journey.record.rejected");
  const payload: Wire<SuggestionPayload> = props.payload;
  switch (payload.kind) {
    case "lever-range":
      return (
        <>
          <p>
            {verb}{" "}
            {t("journey.record.range", {
              lever: t(`lever.name.${payload.lever}`),
              low: formatLever(payload.low, payload.lever, props.language),
              high: formatLever(payload.high, payload.lever, props.language),
            })}
          </p>
          <p className="small muted">
            {payload.source} ({payload.date})
          </p>
        </>
      );
    case "lever-link":
      return (
        <>
          <p>
            {verb} {t("journey.record.link", { lever: t(`lever.name.${payload.lever}`) })}
          </p>
          <blockquote className="decision-quote">{payload.why}</blockquote>
        </>
      );
    case "evidence":
      return (
        <>
          <p>
            {verb} {t("journey.record.evidence", { assumption: t(`assumption.label.${payload.key}`) })}
          </p>
          <blockquote className="decision-quote">{payload.description}</blockquote>
        </>
      );
    case "gap":
      return (
        <p>
          {verb} {t("journey.record.gap", { title: payload.title })}
        </p>
      );
    case "insight":
      return (
        <p>
          {verb} {t("journey.record.insight", { title: payload.title })}
        </p>
      );
    case "assumption-values":
      return (
        <p>
          {verb} {t("journey.record.values", { assumption: t(`assumption.label.${payload.key}`) })}
        </p>
      );
  }
}

export interface ReopenStepProps {
  featureId: string;
  step: ImplementationStep;
  // Called with the feature once the step is reopened.
  onReopened: (view: Wire<FeatureView>) => void;
}

// Under a finished step: reopen it, saying why. The reason joins the
// decision record; the API refuses an empty one too.
export function ReopenStep(props: ReopenStepProps): JSX.Element | null {
  const { t }: Text = useText();
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const [busy, setBusy]: State<boolean> = useState<boolean>(false);
  const canEdit: boolean = useCanEdit();
  if (!canEdit) {
    return null;
  }
  const stepName: string = t(`status.step.${props.step}`);

  async function reopen(): Promise<void> {
    setBusy(true);
    try {
      props.onReopened(await reopenStep(props.featureId, props.step, reason));
      setReason("");
      setError("");
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
    setBusy(false);
  }

  return (
    <section className="panel stack-tight reopen-step">
      <h2>{t("journey.reopen.title", { step: stepName })}</h2>
      <p className="small muted">{t("journey.reopen.help")}</p>
      <label className="field" htmlFor="reopen-reason">
        <span>{t("journey.reopen.reason")}</span>
      </label>
      <textarea
        id="reopen-reason"
        rows={2}
        value={reason}
        placeholder={t("journey.reopen.placeholder")}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setReason(event.target.value)}
      />
      <div>
        <button type="button" disabled={busy || reason.trim() === ""} onClick={(): void => void reopen()}>
          {t("journey.reopen.button", { step: stepName })}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}
