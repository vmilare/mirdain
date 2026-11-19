import { useState } from "react";
import type { JSX } from "react";
import type { Assumption, AssumptionRevision, Evidence } from "../../../src/domain/assumption.ts";
import type { AssumptionFlag } from "../../../src/ledger/confidence.ts";
import type { AssumptionView } from "../../../src/service/case-service.ts";
import { flagSentence } from "../flag-text.ts";
import { formatDate, formatValue } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { AssumptionForm } from "./AssumptionForm.tsx";
import { EvidenceForm } from "./EvidenceForm.tsx";

export interface AssumptionCardProps {
  initiativeId: string;
  view: Wire<AssumptionView>;
  userName: string;
  onChanged: () => void;
}

type Mode = "reading" | "editing" | "adding-evidence";

// One assumption, traceable at a glance (core principle 2): its values, who
// owns it, where it came from, how confident we are and why.
export function AssumptionCard(props: AssumptionCardProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [mode, setMode]: State<Mode> = useState<Mode>("reading");
  const assumption: Wire<Assumption> = props.view.assumption;
  const current: Wire<AssumptionRevision> = assumption.current;

  function done(): void {
    setMode("reading");
    props.onChanged();
  }

  return (
    <article className="card">
      <h3>{t(`assumption.label.${assumption.key}`)}</h3>
      <p className="value">{formatValue(current.values.base, assumption.unit, language)}</p>
      <p className="muted small">
        {t("assumption.pessimistic")}: {formatValue(current.values.pessimistic, assumption.unit, language)} ·{" "}
        {t("assumption.optimistic")}: {formatValue(current.values.optimistic, assumption.unit, language)}
      </p>

      <p className="small">
        <span className={`chip confidence-${current.confidence}`}>
          {t("assumption.confidence")}: {t(`confidence.${current.confidence}`)}
        </span>{" "}
        <span className="muted">
          ({t("assumption.suggestedConfidence", { level: t(`confidence.${props.view.suggestedConfidence}`) })})
        </span>
      </p>

      {props.view.flags.length > 0 && (
        <ul className="flags">
          {props.view.flags.map(
            (flag: Wire<AssumptionFlag>): JSX.Element => (
              <li key={flag.kind}>{flagSentence(flag, t)}</li>
            ),
          )}
        </ul>
      )}

      <dl className="facts small">
        <dt>{t("assumption.owner")}</dt>
        <dd>{current.owner}</dd>
        <dt>{t("assumption.source")}</dt>
        <dd>{t(`source.${current.source}`)}</dd>
        <dt>{t("assumption.customer")}</dt>
        <dd>{assumption.customer}</dd>
        <dt>{t("assumption.need")}</dt>
        <dd>{assumption.need}</dd>
      </dl>
      <p className="muted small">
        {t("assumption.lastChange", {
          date: formatDate(current.changedOn, language),
          person: current.changedBy,
          reason: current.reason,
        })}
      </p>

      <h4>{t("assumption.evidence")}</h4>
      {assumption.evidence.length === 0 && <p className="muted small">{t("assumption.noEvidence")}</p>}
      <ul className="evidence small">
        {assumption.evidence.map(
          (item: Wire<Evidence>, index: number): JSX.Element => (
            <li key={index}>
              <strong>{t(`evidenceType.${item.type}`)}:</strong> {item.description} <span className="muted">({item.reference})</span>
            </li>
          ),
        )}
      </ul>

      {assumption.history.length > 0 && (
        <details className="small">
          <summary>{t("assumption.history", { count: assumption.history.length })}</summary>
          <ul>
            {assumption.history.map(
              (revision: Wire<AssumptionRevision>, index: number): JSX.Element => (
                <li key={index}>
                  {t("assumption.historyEntry", {
                    date: formatDate(revision.changedOn, language),
                    value: formatValue(revision.values.base, assumption.unit, language),
                    person: revision.changedBy,
                    reason: revision.reason,
                  })}
                </li>
              ),
            )}
          </ul>
        </details>
      )}

      {canEdit && mode === "reading" && (
        <div className="actions">
          <button onClick={(): void => setMode("editing")}>{t("assumption.edit")}</button>
          <button onClick={(): void => setMode("adding-evidence")}>{t("assumption.addEvidence")}</button>
        </div>
      )}
      {mode === "editing" && (
        <AssumptionForm
          initiativeId={props.initiativeId}
          assumptionKey={assumption.key}
          initial={assumption}
          userName={props.userName}
          onSaved={done}
          onCancel={(): void => setMode("reading")}
        />
      )}
      {mode === "adding-evidence" && (
        <EvidenceForm
          initiativeId={props.initiativeId}
          assumptionKey={assumption.key}
          userName={props.userName}
          onSaved={done}
          onCancel={(): void => setMode("reading")}
        />
      )}
    </article>
  );
}
