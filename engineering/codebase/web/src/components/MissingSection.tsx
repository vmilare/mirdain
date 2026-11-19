import { useState } from "react";
import type { JSX } from "react";
import type { AssumedStep, CheckItem, GapItem, MissingItem, MissingList } from "../../../src/domain/missing.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { GapProposal, Suggestion } from "../../../src/domain/suggestion.ts";
import { acceptSuggestion, answerNotDesigned, fetchMissing, fetchSuggestions, rejectSuggestion } from "../api.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./AssumptionForm.tsx";
import { FileUploader } from "./BriefFiles.tsx";
import { Analysis, ApplyForm, NoteForm } from "./GapClosing.tsx";

// What's still missing (PRD 03, R7, R9): the analyst's proposed gaps, waiting
// for the PM, then the list itself: the app's own checks first, then the
// accepted gaps in the order they were accepted. In a fixed order until the
// lever map ranks them (R8, PRD 04).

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

  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("brief.missing.title")}</h2>
        <p className="small muted">{t("brief.missing.sub")}</p>
      </div>
      {error !== null && <p className="error">{t("app.error", { message: error })}</p>}
      {proposals.map(
        (proposal: Wire<Suggestion>): JSX.Element => (
          <ProposedGap key={proposal.id} featureId={props.featureId} proposal={proposal} user={props.user} onChanged={props.onChanged} />
        ),
      )}
      {missing.data !== null && missing.data.items.length === 0 && <p className="small muted">{t("brief.missing.empty")}</p>}
      {missing.data !== null && (
        <ol className="missing-list">
          {missing.data.items.map(
            (item: Wire<MissingItem>, index: number): JSX.Element => (
              <MissingRow
                key={index}
                featureId={props.featureId}
                initiativeId={props.initiativeId}
                userName={props.user.name}
                item={item}
                onChanged={props.onChanged}
              />
            ),
          )}
        </ol>
      )}
      {missing.data !== null && <AssumedSteps steps={missing.data.assumedSteps} />}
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

interface MissingRowProps {
  featureId: string;
  initiativeId: string;
  userName: string;
  item: Wire<MissingItem>;
  onChanged: () => void;
}

function MissingRow(props: MissingRowProps): JSX.Element {
  if (props.item.kind === "check") {
    return <CheckRow item={props.item} />;
  }
  return (
    <GapRow featureId={props.featureId} initiativeId={props.initiativeId} userName={props.userName} item={props.item} onChanged={props.onChanged} />
  );
}

interface CheckRowProps {
  item: Wire<CheckItem>;
}

// The app's own check: a core answer still empty, or no bar.
function CheckRow(props: CheckRowProps): JSX.Element {
  const { t }: Text = useText();
  const topic: string = t(`brief.q.${props.item.topic}`);
  return (
    <li>
      <strong>{t("brief.missing.checkTitle", { topic: topic })}</strong>
      <span className="small muted">{t(`brief.missing.checkWhy.${whyKey(props.item.topic)}`)}</span>
    </li>
  );
}

// Why the app asks: the bar and the justification have their own reason;
// every other check is a core answer.
function whyKey(topic: Wire<CheckItem>["topic"]): "bar" | "justification" | "answer" {
  if (topic === "bar" || topic === "justification") {
    return topic;
  }
  return "answer";
}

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
  const { t }: Text = useText();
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
