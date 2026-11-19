import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { BarException, BarInForce, FeatureBar } from "../../../src/domain/bar.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { ExceptionAnswer } from "../../../src/service/bar-service.ts";
import { answerBarException, fetchFeatureBar, requestBarException, setBarEstimate } from "../api.ts";
import { formatDate } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text, Translate } from "../react-helpers.ts";
import type { Language } from "../i18n.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./AssumptionForm.tsx";

// The bar (PRD 03, R10): the payback the case is judged against. Finance
// sets it for the company; before that, the PM types an estimate; after
// that, the PM can ask Finance for an exception, which counts only once
// Finance approves it.

export interface BarPanelProps {
  featureId: string;
  user: Wire<User>;
  // The brief's refresh counter (BriefScreen.tsx).
  round: number;
  onChanged: () => void;
}

export function BarPanel(props: BarPanelProps): JSX.Element {
  const { t }: Text = useText();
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
    <div className="answer bar">
      <span className="field">
        <span>{t("brief.q.bar")}</span>
      </span>
      <BarStatement bar={bar} />
      <p className="small muted">{t("brief.bar.countsFrom")}</p>
      {bar.company === null && <EstimateForm featureId={props.featureId} onSaved={props.onChanged} />}
      {bar.company !== null && bar.waiting === null && <ExceptionForm featureId={props.featureId} onSent={props.onChanged} />}
      {bar.waiting !== null && (
        <WaitingRequest featureId={props.featureId} request={bar.waiting} bar={bar} user={props.user} onAnswered={props.onChanged} />
      )}
      <PastRequests requests={bar.exceptions} />
    </div>
  );
}

interface BarStatementProps {
  bar: Wire<FeatureBar>;
}

// One sentence: the bar in force and where it comes from. Color is never the
// only signal: the source is always written.
function BarStatement(props: BarStatementProps): JSX.Element {
  const { t, language }: Text = useText();
  const inForce: Wire<BarInForce> = props.bar.inForce;
  const date: string = inForce.setOn === null ? "" : formatDate(inForce.setOn, language);
  const values: Record<string, string | number> = {
    months: inForce.paybackMonths,
    name: inForce.setBy ?? "",
    date: date,
    company: props.bar.company?.paybackMonths ?? "",
  };
  return (
    <p>
      <strong>{t("brief.bar.value", { months: inForce.paybackMonths })}</strong>{" "}
      <span className="chip source-chip">{t(`brief.bar.source.${inForce.source}`, values)}</span>
    </p>
  );
}

interface EstimateFormProps {
  featureId: string;
  onSaved: () => void;
}

// Before company setup, the PM's own number, labelled "my estimate" (R3).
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
      <MonthsField label={t("brief.bar.myEstimate")} value={months} onChange={setMonths} />
      <button type="submit" disabled={months === ""}>
        {t("brief.bar.saveEstimate")}
      </button>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}

interface ExceptionFormProps {
  featureId: string;
  onSent: () => void;
}

// Closed until asked for: most features live with the company's bar.
function ExceptionForm(props: ExceptionFormProps): JSX.Element {
  const { t }: Text = useText();
  const [open, setOpen]: State<boolean> = useState<boolean>(false);
  const [months, setMonths]: State<string> = useState<string>("");
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await requestBarException(props.featureId, Number(months), reason);
      setOpen(false);
      setError("");
      props.onSent();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  if (!open) {
    return (
      <div>
        <button type="button" onClick={(): void => setOpen(true)}>
          {t("brief.bar.request")}
        </button>
      </div>
    );
  }
  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <MonthsField label={t("brief.bar.proposed")} value={months} onChange={setMonths} />
      <label className="field">
        <span>{t("brief.bar.reason")}</span>
        <textarea
          rows={2}
          value={reason}
          placeholder={t("brief.bar.reasonPlaceholder")}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setReason(event.target.value)}
        />
      </label>
      {error !== "" && <p className="error small">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={months === "" || reason.trim() === ""}>
          {t("brief.bar.send")}
        </button>
        <button type="button" onClick={(): void => setOpen(false)}>
          {t("brief.bar.cancel")}
        </button>
      </div>
    </form>
  );
}

interface WaitingRequestProps {
  featureId: string;
  request: Wire<BarException>;
  bar: Wire<FeatureBar>;
  user: Wire<User>;
  onAnswered: () => void;
}

// A request waiting for Finance. Finance sees Approve and Reject, except on
// their own request; everyone else sees that it waits. The API refuses the
// rest anyway (403): hiding the buttons is about not offering what won't
// work.
function WaitingRequest(props: WaitingRequestProps): JSX.Element {
  const { t }: Text = useText();
  const [note, setNote]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const canAnswer: boolean = props.user.role === "finance" && props.user.name !== props.request.requestedBy;

  async function answer(choice: ExceptionAnswer): Promise<void> {
    try {
      await answerBarException(props.featureId, props.request.id, choice, note);
      setError("");
      props.onAnswered();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className="card stack-tight">
      <p className="small">
        {t("brief.bar.waiting", {
          months: props.request.paybackMonths,
          name: props.request.requestedBy,
          company: props.bar.company?.paybackMonths ?? "",
        })}
      </p>
      <p className="small muted">“{props.request.reason}”</p>
      {canAnswer && (
        <>
          <label className="field">
            <span>{t("brief.bar.note")}</span>
            <input value={note} onChange={(event: ChangeEvent<HTMLInputElement>): void => setNote(event.target.value)} />
          </label>
          <div className="actions">
            <button className="primary" type="button" onClick={(): void => void answer("approve")}>
              {t("brief.bar.approve")}
            </button>
            <button type="button" onClick={(): void => void answer("reject")}>
              {t("brief.bar.reject")}
            </button>
          </div>
        </>
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}

interface PastRequestsProps {
  requests: Wire<BarException>[];
}

// Requests Finance already answered, with who and when, so the history of
// the bar is visible.
function PastRequests(props: PastRequestsProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const answered: Wire<BarException>[] = props.requests.filter(
    (request: Wire<BarException>): boolean => request.status !== "waiting",
  );
  if (answered.length === 0) {
    return null;
  }
  return (
    <details className="history small">
      <summary>{t("brief.bar.past", { count: answered.length })}</summary>
      <ul className="list-plain">
        {answered.map(
          (request: Wire<BarException>): JSX.Element => (
            <li key={request.id}>
              {t("brief.bar.requestLine", {
                months: request.paybackMonths,
                name: request.requestedBy,
                date: formatDate(request.requestedOn, language),
                reason: request.reason,
              })}{" "}
              <strong>{decisionText(request, t, language)}</strong>
              {request.note !== "" && <span className="muted"> · “{request.note}”</span>}
            </li>
          ),
        )}
      </ul>
    </details>
  );
}

// "Approved by Carla on 20 Nov." The filter above already dropped waiting
// requests, but its type doesn't say so; checking again here narrows
// `status` to "approved" | "rejected", the two labels that exist.
function decisionText(request: Wire<BarException>, t: Translate, language: Language): string {
  const status: Wire<BarException>["status"] = request.status;
  if (status === "waiting") {
    return "";
  }
  const date: string = request.decidedOn === null ? "" : formatDate(request.decidedOn, language);
  return t(`brief.bar.decided.${status}`, { name: request.decidedBy ?? "", date: date });
}

interface MonthsFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

// Whole months; the server checks the range and says so.
function MonthsField(props: MonthsFieldProps): JSX.Element {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        type="number"
        min={1}
        step={1}
        inputMode="numeric"
        value={props.value}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => props.onChange(event.target.value)}
      />
    </label>
  );
}
