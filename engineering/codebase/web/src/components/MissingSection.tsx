import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { AssumedStep, GapItem, MissingList } from "../../../src/domain/missing.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { GapProposal, Suggestion } from "../../../src/domain/suggestion.ts";
import { acceptSuggestion, addRisk, answerNotDesigned, fetchMissing, fetchSuggestions, rejectSuggestion } from "../api.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { FileUploader } from "./BriefFiles.tsx";
import { Analysis, ApplyForm, NoteForm } from "./GapClosing.tsx";
import { PanelHead } from "./PanelHead.tsx";

// The brief's risks (PRD 03, R7, R9; decision log, 2026-11-30): what could
// weaken the case, including evidence that's still missing. The PM adds the
// risks they already see; the analyst's proposals wait for the PM; each one
// closes with what was found. Optional: risks never block the brief. The
// app's own checks aren't listed here: "To finish Brief" lists them.
// Stored as gaps (the analyst's word for a missing piece of evidence).

export interface MissingSectionProps {
  featureId: string;
  initiativeId: string;
  user: Wire<User>;
  round: number;
  onChanged: () => void;
}

export function MissingSection(props: MissingSectionProps): JSX.Element {
  const { t }: Text = useText();
  const key: string = `${props.featureId}:${props.round}`;
  const missing: Loaded<Wire<MissingList>> = useLoader((): Promise<Wire<MissingList>> => fetchMissing(props.featureId), `missing:${key}`);
  const pending: Loaded<Wire<Suggestion[]>> = useLoader(
    (): Promise<Wire<Suggestion[]>> => fetchSuggestions(props.initiativeId, "pending"),
    `gaps:${key}`,
  );
  const proposals: Wire<Suggestion>[] = (pending.data ?? []).filter(
    (suggestion: Wire<Suggestion>): boolean => suggestion.payload.kind === "gap",
  );
  const error: string | null = missing.error ?? pending.error;
  const risks: Wire<GapItem>[] = [];
  for (const item of missing.data?.items ?? []) {
    if (item.kind === "gap") {
      risks.push(item);
    }
  }

  return (
    <section className="panel stack-tight">
      <PanelHead eyebrow={t("brief.panel.risks.eyebrow")} title={t("brief.panel.risks.title")} lead={t("brief.panel.risks.lead")} />
      {error !== null && <p className="error">{t("app.error", { message: error })}</p>}
      {proposals.map(
        (proposal: Wire<Suggestion>): JSX.Element => (
          <ProposedGap key={proposal.id} featureId={props.featureId} proposal={proposal} user={props.user} onChanged={props.onChanged} />
        ),
      )}
      {missing.data !== null && risks.length === 0 && <p className="small muted">{t("brief.missing.empty")}</p>}
      {risks.length > 0 && (
        <ol className="missing-list">
          {risks.map(
            (risk: Wire<GapItem>): JSX.Element => (
              <GapRow
                key={risk.suggestionId}
                featureId={props.featureId}
                initiativeId={props.initiativeId}
                userName={props.user.name}
                item={risk}
                onChanged={props.onChanged}
              />
            ),
          )}
        </ol>
      )}
      {missing.data !== null && <AssumedSteps steps={missing.data.assumedSteps} />}
      <AddRisk featureId={props.featureId} onAdded={props.onChanged} />
    </section>
  );
}

// ---- A gap the analyst proposed ----

interface ProposedGapProps {
  featureId: string;
  proposal: Wire<Suggestion>;
  user: Wire<User>;
  onChanged: () => void;
}

// Suggested content looks different: dashed, marked as the analyst's.
function ProposedGap(props: ProposedGapProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");
  const payload: Wire<Suggestion>["payload"] = props.proposal.payload;
  if (payload.kind !== "gap") {
    return null;
  }
  const gap: Wire<GapProposal> = payload;

  async function act(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
      setError("");
      props.onChanged();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <article className="card suggestion stack-tight">
      <p className="eyebrow">{t("brief.missing.proposed", { who: props.proposal.proposedBy })}</p>
      <GapText gap={gap} />
      <div className="actions" hidden={!canEdit}>
        <button className="primary" type="button" onClick={(): void => void act((): Promise<unknown> => acceptSuggestion(props.proposal.id, props.user.name))}>
          {t("brief.missing.accept")}
        </button>
        {gap.screenRequest !== null && (
          <button type="button" onClick={(): void => void act((): Promise<unknown> => answerNotDesigned(props.featureId, props.proposal.id))}>
            {t("brief.missing.notDesigned")}
          </button>
        )}
        <button type="button" onClick={(): void => void act((): Promise<unknown> => rejectSuggestion(props.proposal.id))}>
          {t("brief.missing.dismiss")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </article>
  );
}

// ---- The list ----

interface GapRowProps {
  featureId: string;
  initiativeId: string;
  userName: string;
  item: Wire<GapItem>;
  onChanged: () => void;
}

// What the PM is doing with an open gap: nothing yet, applying what they
// found to the case, or closing it with a note.
type Closing = "none" | "apply" | "note";

// An accepted gap. Open: the ways to close it. Closed: struck through, with
// its analysis (what was found, the source, the change to the case).
function GapRow(props: GapRowProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [closing, setClosing]: State<Closing> = useState<Closing>("none");
  const [error, setError]: State<string> = useState<string>("");
  const gap: Wire<GapProposal> = props.item.gap;
  const closure: Wire<GapItem>["closure"] = props.item.closure;

  async function notDesigned(): Promise<void> {
    try {
      await answerNotDesigned(props.featureId, props.item.suggestionId);
      setError("");
      props.onChanged();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function done(): void {
    setClosing("none");
    props.onChanged();
  }

  return (
    <li className={closure === null ? "" : "done"}>
      <GapText gap={gap} />
      <span className="small muted">{t("brief.missing.addedBy", { name: props.item.acceptedBy, date: formatDate(props.item.acceptedOn, language) })}</span>
      {closure !== null && <Analysis closure={closure} />}
      {closure === null && closing === "none" && (
        <div className="actions" hidden={!canEdit}>
          {gap.assumption !== null && (
            <button className="primary" type="button" onClick={(): void => setClosing("apply")}>
              {t("brief.missing.apply")}
            </button>
          )}
          {gap.screenRequest !== null && (
            <>
              <FileUploader featureId={props.featureId} kind="screen" label={t("brief.missing.attachScreen")} onUploaded={props.onChanged} />
              <button type="button" onClick={(): void => void notDesigned()}>
                {t("brief.missing.notDesigned")}
              </button>
            </>
          )}
          <button type="button" onClick={(): void => setClosing("note")}>
            {t("brief.missing.note")}
          </button>
        </div>
      )}
      {closure === null && closing === "apply" && gap.assumption !== null && (
        <ApplyForm
          featureId={props.featureId}
          initiativeId={props.initiativeId}
          suggestionId={props.item.suggestionId}
          assumptionKey={gap.assumption}
          userName={props.userName}
          onDone={done}
          onCancel={(): void => setClosing("none")}
        />
      )}
      {closure === null && closing === "note" && (
        <NoteForm featureId={props.featureId} suggestionId={props.item.suggestionId} onDone={done} onCancel={(): void => setClosing("none")} />
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </li>
  );
}

interface GapTextProps {
  gap: Wire<GapProposal>;
}

// Title, why it matters, the assumption it would change and, for a screen
// request, the step it can't see. No "how to get it": that's the PM's call.
function GapText(props: GapTextProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <>
      <strong>{props.gap.title}</strong>
      <span className="small">{props.gap.why}</span>
      {props.gap.assumption !== null && (
        <span className="small muted">{t("inbox.wouldChange", { assumption: t(`assumption.label.${props.gap.assumption}`) })}</span>
      )}
      {props.gap.screenRequest !== null && (
        <span className="small muted">{t("brief.missing.screenStep", { step: props.gap.screenRequest.step })}</span>
      )}
    </>
  );
}

interface AssumedStepsProps {
  steps: Wire<AssumedStep>[];
}

// R9: steps the PM said aren't designed yet. The analyst assumes them, and
// the brief says so, labelled.
function AssumedSteps(props: AssumedStepsProps): JSX.Element | null {
  const { t, language }: Text = useText();
  if (props.steps.length === 0) {
    return null;
  }
  return (
    <ul className="list-plain small">
      {props.steps.map(
        (step: Wire<AssumedStep>, index: number): JSX.Element => (
          <li key={index} className="warning">
            {t("brief.missing.assumedStep", { step: step.step, name: step.saidBy, date: formatDate(step.saidOn, language) })}
          </li>
        ),
      )}
    </ul>
  );
}

// ---- A risk the PM adds ----

interface AddRiskProps {
  featureId: string;
  onAdded: () => void;
}

// A button that opens two fields: the risk, and the facts behind the
// concern. Both are needed: a risk without its reason can't be weighed.
function AddRisk(props: AddRiskProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [open, setOpen]: State<boolean> = useState<boolean>(false);
  const [title, setTitle]: State<string> = useState<string>("");
  const [why, setWhy]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  if (!canEdit) {
    return null;
  }
  if (!open) {
    return (
      <div>
        <button type="button" onClick={(): void => setOpen(true)}>
          {t("brief.missing.addRisk")}
        </button>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await addRisk(props.featureId, title, why);
      setTitle("");
      setWhy("");
      setError("");
      setOpen(false);
      props.onAdded();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <label>
        {t("brief.missing.riskTitle")}
        <input value={title} placeholder={t("brief.missing.riskTitlePlaceholder")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setTitle(event.target.value)} />
      </label>
      <label>
        {t("brief.missing.riskWhy")}
        <textarea rows={2} value={why} placeholder={t("brief.missing.riskWhyPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setWhy(event.target.value)} />
      </label>
      {error !== "" && <p className="error small">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={title.trim() === "" || why.trim() === ""}>
          {t("brief.missing.riskSave")}
        </button>
        <button type="button" onClick={(): void => setOpen(false)}>
          {t("brief.cancel")}
        </button>
      </div>
    </form>
  );
}
