import { useState } from "react";
import type { JSX } from "react";
import type { Unit } from "../../../src/domain/assumption.ts";
import type { Suggestion, SuggestionPayload } from "../../../src/domain/suggestion.ts";
import { RETENTION_TEMPLATE } from "../../../src/ledger/retention-template.ts";
import { acceptSuggestion, rejectSuggestion } from "../api.ts";
import { formatLever } from "../lever-format.ts";
import { formatDate, formatValue } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError, TextField } from "./AssumptionForm.tsx";

export interface SuggestionCardProps {
  suggestion: Wire<Suggestion>;
  userName: string;
  onDecided: () => void;
}

// One AI suggestion. Accepting needs a human owner (core principle 3); the
// owner defaults to the person deciding but can be someone else.
export function SuggestionCard(props: SuggestionCardProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [owner, setOwner]: State<string> = useState<string>(props.userName);
  const [error, setError]: State<string | null> = useState<string | null>(null);
  const suggestion: Wire<Suggestion> = props.suggestion;

  async function decide(accept: boolean): Promise<void> {
    if (props.userName === "") {
      setError(t("app.needName"));
      return;
    }
    try {
      if (accept) {
        await acceptSuggestion(suggestion.id, owner);
      } else {
        await rejectSuggestion(suggestion.id);
      }
      props.onDecided();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <article className="card suggestion">
      <p className="eyebrow">{t(`inbox.kind.${suggestion.payload.kind}`)}</p>
      <PayloadDetails payload={suggestion.payload} />
      <p className="muted small">
        {t("inbox.proposedBy", { who: suggestion.proposedBy, date: formatDate(suggestion.createdOn, language) })}
      </p>
      {canEdit && (
        <>
          <TextField label={t("inbox.owner")} value={owner} onChange={setOwner} />
          {error !== null && <p className="error small">{error}</p>}
          <div className="actions">
            <button className="primary" onClick={(): void => void decide(true)}>
              {t("inbox.accept")}
            </button>
            <button onClick={(): void => void decide(false)}>{t("inbox.reject")}</button>
          </div>
        </>
      )}
    </article>
  );
}

interface PayloadDetailsProps {
  payload: Wire<SuggestionPayload>;
}

// What is being proposed. One branch per kind of suggestion; the `kind`
// check narrows the type, so each branch sees only its own fields.
function PayloadDetails(props: PayloadDetailsProps): JSX.Element {
  const { t, language }: Text = useText();
  const payload: Wire<SuggestionPayload> = props.payload;

  if (payload.kind === "assumption-values") {
    const unit: Unit = RETENTION_TEMPLATE[payload.key].unit;
    return (
      <div>
        <h3>{t(`assumption.label.${payload.key}`)}</h3>
        <p className="value">{formatValue(payload.values.base, unit, language)}</p>
        <p className="muted small">
          {t("assumption.pessimistic")}: {formatValue(payload.values.pessimistic, unit, language)} ·{" "}
          {t("assumption.optimistic")}: {formatValue(payload.values.optimistic, unit, language)} ·{" "}
          {t("assumption.confidence")}: {t(`confidence.${payload.confidence}`)}
        </p>
        <p className="small">
          <strong>{t("inbox.rationale")}:</strong> {payload.rationale}
        </p>
        <p className="muted small">
          {t("assumption.customer")}: {payload.customer} · {t("assumption.need")}: {payload.need}
        </p>
      </div>
    );
  }

  if (payload.kind === "evidence") {
    return (
      <div>
        <h3>{t(`assumption.label.${payload.key}`)}</h3>
        <p className="small">
          <strong>{t(`evidenceType.${payload.type}`)}:</strong> {payload.description}
        </p>
        <p className="muted small">{payload.reference}</p>
      </div>
    );
  }

  if (payload.kind === "lever-range") {
    return (
      <div>
        <h3>{t(`lever.name.${payload.lever}`)}</h3>
        <p className="value">
          {formatLever(payload.low, payload.lever, language)} – {formatLever(payload.high, payload.lever, language)}
        </p>
        <p className="small">{payload.why}</p>
        <p className="muted small">
          {t("inbox.sources")}: {payload.source} ({payload.date})
        </p>
      </div>
    );
  }

  if (payload.kind === "lever-link") {
    return (
      <div>
        <h3>{t("inbox.movesLever", { lever: t(`lever.name.${payload.lever}`) })}</h3>
        <p className="small">{payload.why}</p>
      </div>
    );
  }

  if (payload.kind === "gap") {
    return (
      <div>
        <h3>{payload.title}</h3>
        <p className="small">
          <strong>{t("inbox.why")}:</strong> {payload.why}
        </p>
        {payload.assumption !== null && (
          <p className="muted small">{t("inbox.wouldChange", { assumption: t(`assumption.label.${payload.assumption}`) })}</p>
        )}
        {payload.screenRequest !== null && (
          <p className="muted small">
            {t("inbox.screenRequest", {
              step: payload.screenRequest.step,
              assumption: t(`assumption.label.${payload.screenRequest.assumption}`),
            })}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <span className="chip">{t(`inbox.category.${payload.category}`)}</span>
      <h3>{payload.title}</h3>
      <p className="small">{payload.detail}</p>
      {payload.sources.length > 0 && (
        <p className="muted small">
          {t("inbox.sources")}: {payload.sources.join(" · ")}
        </p>
      )}
    </div>
  );
}
