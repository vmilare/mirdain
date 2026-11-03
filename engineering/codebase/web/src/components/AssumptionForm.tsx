import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { ChangeAssumptionRequest } from "../../../src/api/requests.ts";
import type { Assumption, AssumptionKey, Confidence } from "../../../src/domain/assumption.ts";
import { ApiError, saveAssumption } from "../api.ts";
import { messageOf, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

export interface AssumptionFormProps {
  initiativeId: string;
  assumptionKey: AssumptionKey;
  // The current values to start from, or null for a new assumption.
  initial: Wire<Assumption> | null;
  userName: string;
  onSaved: () => void;
  onCancel: () => void;
}

const CONFIDENCE_LEVELS: Confidence[] = ["low", "medium", "high"];

// Changes an assumption by adding a revision: the old values stay in the
// history (core principle 2). Values are typed in the model's units
// (0.015 for 1.5%) and sent as text; the server checks them.
export function AssumptionForm(props: AssumptionFormProps): JSX.Element {
  const { t }: Text = useText();
  const initial: Wire<Assumption> | null = props.initial;
  const [pessimistic, setPessimistic]: State<string> = useState<string>(initial?.current.values.pessimistic ?? "");
  const [base, setBase]: State<string> = useState<string>(initial?.current.values.base ?? "");
  const [optimistic, setOptimistic]: State<string> = useState<string>(initial?.current.values.optimistic ?? "");
  const [confidence, setConfidence]: State<Confidence> = useState<Confidence>(initial?.current.confidence ?? "low");
  const [owner, setOwner]: State<string> = useState<string>(initial?.current.owner ?? props.userName);
  const [customer, setCustomer]: State<string> = useState<string>(initial?.customer ?? "");
  const [need, setNeed]: State<string> = useState<string>(initial?.need ?? "");
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string | null> = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    // Stop the browser from reloading the page (2026-10-19 log, section 14).
    event.preventDefault();
    if (props.userName === "") {
      setError(t("app.needName"));
      return;
    }
    const request: Wire<ChangeAssumptionRequest> = {
      change: {
        customer: customer,
        need: need,
        values: { pessimistic: pessimistic.trim(), base: base.trim(), optimistic: optimistic.trim() },
        confidence: confidence,
        owner: owner,
        reason: reason,
        source: "manual",
      },
      changedBy: props.userName,
    };
    try {
      await saveAssumption(props.initiativeId, props.assumptionKey, request);
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function changeConfidence(event: ChangeEvent<HTMLSelectElement>): void {
    const chosen: Confidence | undefined = CONFIDENCE_LEVELS.find((level: Confidence): boolean => level === event.target.value);
    setConfidence(chosen ?? "low");
  }

  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <p className="muted small">{t("assumption.valuesHint")}</p>
      <div className="three-columns">
        <TextField label={t("assumption.pessimistic")} value={pessimistic} onChange={setPessimistic} />
        <TextField label={t("assumption.base")} value={base} onChange={setBase} />
        <TextField label={t("assumption.optimistic")} value={optimistic} onChange={setOptimistic} />
      </div>
      <label>
        {t("assumption.confidence")}
        <select value={confidence} onChange={changeConfidence}>
          {CONFIDENCE_LEVELS.map(
            (level: Confidence): JSX.Element => (
              <option key={level} value={level}>
                {t(`confidence.${level}`)}
              </option>
            ),
          )}
        </select>
      </label>
      <TextField label={t("assumption.owner")} value={owner} onChange={setOwner} />
      <TextField label={t("assumption.customer")} value={customer} onChange={setCustomer} />
      <TextField label={t("assumption.need")} value={need} onChange={setNeed} />
      <TextField label={t("assumption.reason")} value={reason} onChange={setReason} />
      {error !== null && <p className="error small">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">
          {t("assumption.save")}
        </button>
        <button type="button" onClick={props.onCancel}>
          {t("assumption.cancel")}
        </button>
      </div>
    </form>
  );
}

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

// A labelled text input whose value lives in the parent's state
// (a "controlled" input).
export function TextField(props: TextFieldProps): JSX.Element {
  return (
    <label>
      {props.label}
      <input
        value={props.value}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => props.onChange(event.target.value)}
      />
    </label>
  );
}

// The server's message, plus which fields it refused.
export function describeError(caught: unknown): string {
  if (caught instanceof ApiError && caught.issues.length > 0) {
    const fields: string[] = [];
    for (const issue of caught.issues) {
      fields.push(`${issue.path}: ${issue.message}`);
    }
    return `${caught.message} (${fields.join("; ")})`;
  }
  return messageOf(caught);
}
