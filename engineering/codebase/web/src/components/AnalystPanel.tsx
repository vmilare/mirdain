import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { ScenarioValues } from "../../../src/domain/assumption.ts";
import type {
  AssumptionValuesProposal,
  CostProposal,
  DriverEvidenceProposal,
  FrameProposal,
  GoalProposal,
  InsightProposal,
  RolloutProposal,
  SizingDraftProposal,
  Suggestion,
} from "../../../src/domain/suggestion.ts";
import type { Factor } from "../../../src/domain/sizing.ts";
import { LEVER_SIDE } from "../../../src/domain/levers.ts";
import type { DriverSizingView, SizingView } from "../../../src/service/sizing-service.ts";
import { formatFactor } from "../sizing-format.ts";
import { factorName } from "./SizingFields.tsx";
import { RETENTION_TEMPLATE } from "../../../src/ledger/retention-template.ts";
import type { AnalystCard, CardEffect } from "../../../src/service/card-service.ts";
import { acceptSuggestion, adaptSuggestion, rejectSuggestion } from "../api.ts";
import { formatDate, formatValue } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text, Translate } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { ANCHORS } from "../jump.ts";
import { describeError } from "./form-helpers.tsx";

// The analyst panel of value ideation (PRD 05, R2 to R4, R8): the cards
// Claude proposed, waiting ones first. Suggested content looks different
// from computed and found content (R3): a dashed violet edge, an AI mark,
// and Adopt / Adapt / Dismiss. Nothing reaches the case until the PM
// decides (core principle 3).

export interface AnalystPanelProps {
  cards: Wire<AnalystCard>[];
  userName: string;
  // Value sizing's view, to name a goal's factors; null elsewhere.
  sizing: Wire<SizingView> | null;
  // A card was decided: the case and the panel reload.
  onDecided: () => void;
}

export function AnalystPanel(props: AnalystPanelProps): JSX.Element {
  const { t }: Text = useText();
  const waiting: Wire<AnalystCard>[] = props.cards.filter((card: Wire<AnalystCard>): boolean => card.suggestion.status === "pending");
  const decided: Wire<AnalystCard>[] = props.cards.filter((card: Wire<AnalystCard>): boolean => card.suggestion.status !== "pending");
  // The first waiting card in screen order: the finish panel jumps here.
  const firstWaiting: number | null = firstInGroups(waiting);
  return (
    <aside className="panel stack-tight analyst-panel">
      <div>
        <h2>{t("ideation.panel.title")}</h2>
        <p className="small muted">{t("ideation.panel.sub")}</p>
        {waiting.length > 0 && <p className="small">{t("ideation.panel.waiting", { count: waiting.length })}</p>}
      </div>
      {props.cards.length === 0 && <p className="muted small">{t("ideation.panel.empty")}</p>}
      {GROUPS.map((group: CardGroup): JSX.Element | null => {
        const waitingHere: Wire<AnalystCard>[] = inGroup(waiting, group);
        const decidedHere: Wire<AnalystCard>[] = inGroup(decided, group);
        if (waitingHere.length + decidedHere.length === 0) {
          return null;
        }
        return (
          <details key={group} className="card-group" open={waitingHere.length > 0}>
            <summary>
              {t(`ideation.panel.group.${group}`)}{" "}
              <span className="muted">
                · {waitingHere.length > 0 ? t("ideation.panel.groupWaiting", { count: waitingHere.length, total: waitingHere.length + decidedHere.length }) : t("ideation.panel.groupDecided", { count: decidedHere.length })}
              </span>
            </summary>
            <div className="stack-tight">
              {waitingHere.concat(decidedHere).map(
                (card: Wire<AnalystCard>): JSX.Element => (
                  <CardView
                    key={card.suggestion.id}
                    card={card}
                    anchor={card.suggestion.id === firstWaiting ? ANCHORS.firstWaitingCard : undefined}
                    userName={props.userName}
                    sizing={props.sizing}
                    onDecided={props.onDecided}
                  />
                ),
              )}
            </div>
          </details>
        );
      })}
    </aside>
  );
}

// The panel's sections, in the order the PM works through them (founder,
// 2026-12-02: one long mixed list was hard to follow; then, split what's on
// the revenue side from what's on the cost side). The draft covers both, so
// it comes first, on its own.
type CardGroup = "draft" | "revenue" | "cost" | "questions" | "proposals" | "analogues";

const GROUPS: CardGroup[] = ["draft", "revenue", "cost", "questions", "proposals", "analogues"];

function groupOf(card: Wire<AnalystCard>): CardGroup {
  const payload: Wire<AnalystCard>["suggestion"]["payload"] = card.suggestion.payload;
  switch (payload.kind) {
    case "sizing-draft":
      return "draft";
    case "sizing-cost":
      return "cost";
    case "driver-evidence":
    case "sizing-goal":
    case "sizing-frame":
      return LEVER_SIDE[payload.lever];
    case "insight":
      return payload.category === "competitor" ? "analogues" : "questions";
    case "sizing-rollout":
    case "assumption-values":
    case "evidence":
    case "gap":
    case "lever-range":
    case "lever-link":
      return "proposals";
  }
}

function inGroup(cards: Wire<AnalystCard>[], group: CardGroup): Wire<AnalystCard>[] {
  return cards.filter((card: Wire<AnalystCard>): boolean => groupOf(card) === group);
}

function firstInGroups(waiting: Wire<AnalystCard>[]): number | null {
  for (const group of GROUPS) {
    const first: Wire<AnalystCard> | undefined = inGroup(waiting, group)[0];
    if (first !== undefined) {
      return first.suggestion.id;
    }
  }
  return null;
}

interface CardViewProps {
  card: Wire<AnalystCard>;
  anchor: string | undefined;
  userName: string;
  sizing: Wire<SizingView> | null;
  onDecided: () => void;
}

function CardView(props: CardViewProps): JSX.Element {
  const { t, language }: Text = useText();
  const suggestion: Wire<Suggestion> = props.card.suggestion;
  const dismissed: boolean = suggestion.status === "rejected";
  return (
    <article id={props.anchor} className={`card suggestion stack-tight analyst-card${dismissed ? " is-dismissed" : ""}`}>
      <p className="eyebrow">
        <span className="ai-mark" aria-hidden="true">
          ✦
        </span>{" "}
        {t(`ideation.panel.kind.${props.card.kind}`)} · {t("ideation.panel.proposedBy", { who: suggestion.proposedBy, date: formatDate(suggestion.createdOn, language) })}
      </p>
      <CardBody
        payload={suggestion.payload}
        factual={props.card.kind === "analogue" || props.card.kind === "benchmark" || props.card.kind === "evidence"}
        sizing={props.sizing}
        t={t}
        language={language}
      />
      {props.card.effect !== null && <EffectLine effect={props.card.effect} t={t} />}
      {!props.card.applies && <p className="warning small">{t("ideation.panel.noLongerApplies")}</p>}
      {suggestion.status === "pending" ? (
        <CardActions card={props.card} userName={props.userName} onDecided={props.onDecided} />
      ) : (
        <DecidedLine suggestion={suggestion} t={t} language={language} />
      )}
    </article>
  );
}

interface CardBodyProps {
  payload: Wire<Suggestion>["payload"];
  // Analogues and benchmarks state facts, which need a source (R3);
  // challenges and risks are the analyst's questions.
  factual: boolean;
  sizing: Wire<SizingView> | null;
  t: Translate;
  language: Language;
}

function CardBody(props: CardBodyProps): JSX.Element | null {
  switch (props.payload.kind) {
    case "insight":
      return <InsightBody payload={props.payload} factual={props.factual} t={props.t} />;
    case "assumption-values":
      return <BenchmarkBody payload={props.payload} t={props.t} language={props.language} />;
    case "driver-evidence":
      return <EvidenceBody payload={props.payload} t={props.t} />;
    case "sizing-frame":
      return <FrameBody payload={props.payload} t={props.t} />;
    case "sizing-goal":
      return <GoalBody payload={props.payload} sizing={props.sizing} t={props.t} language={props.language} />;
    case "sizing-cost":
      return <CostBody payload={props.payload} t={props.t} language={props.language} />;
    case "sizing-rollout":
      return <RolloutBody payload={props.payload} t={props.t} />;
    case "sizing-draft":
      return <DraftBody payload={props.payload} t={props.t} />;
    case "evidence":
    case "gap":
    case "lever-range":
    case "lever-link":
      return null;
  }
}

// ---- Value sizing's cards (PRD 05, section R) ----

interface EvidenceBodyProps {
  payload: Wire<DriverEvidenceProposal>;
  t: Translate;
}

// A study, analogue or the company's own data: the finding, how strong and
// how comparable it is, what it means for the driver, and its sources.
function EvidenceBody(props: EvidenceBodyProps): JSX.Element {
  const t: Translate = props.t;
  const payload: Wire<DriverEvidenceProposal> = props.payload;
  return (
    <>
      <h3 className="card-title">{payload.title}</h3>
      <p className="small">
        <span className="chip">{t(`sizing.evidence.kind.${payload.evidenceKind}`)}</span>{" "}
        <span className="chip">{t(`sizing.evidence.strength.${payload.strength}`)}</span>{" "}
        <span className="muted">{t("sizing.evidence.for", { lever: t(`lever.name.${payload.lever}`) })}</span>
      </p>
      <p className="small">{payload.finding}</p>
      {payload.quote !== "" && <blockquote className="decision-quote small">{t("sizing.evidence.quote", { quote: payload.quote })}</blockquote>}
      <p className="small">
        <span className="muted">{t("sizing.evidence.onScale")}: </span>
        {payload.onDriverScale}
      </p>
      <p className="small muted">
        {t("sizing.evidence.comparable", {
          country: t(`sizing.evidence.comparability.${payload.country}`),
          customers: t(`sizing.evidence.comparability.${payload.customers}`),
          product: t(`sizing.evidence.comparability.${payload.product}`),
        })}
      </p>
      <Sources sources={payload.sources.map((source: string): string => `${source} (${payload.date})`)} t={t} />
    </>
  );
}

interface FrameBodyProps {
  payload: Wire<FrameProposal>;
  t: Translate;
}

function FrameBody(props: FrameBodyProps): JSX.Element {
  const t: Translate = props.t;
  const names: string[] = props.payload.factors.map((factor: Wire<Factor>): string => factor.name);
  return (
    <>
      <h3 className="card-title">{t("sizing.cards.frame", { lever: t(`lever.name.${props.payload.lever}`) })}</h3>
      <p className="frame-line small">{names.join(" × ")}</p>
      <p className="small">
        <span className="muted">{t("ideation.panel.soWhat")}: </span>
        {props.payload.why}
      </p>
    </>
  );
}

interface GoalBodyProps {
  payload: Wire<GoalProposal>;
  sizing: Wire<SizingView> | null;
  t: Translate;
  language: Language;
}

// Each factor's three values, named and formatted from the driver's
// current frame.
function GoalBody(props: GoalBodyProps): JSX.Element {
  const t: Translate = props.t;
  const payload: Wire<GoalProposal> = props.payload;
  const driver: Wire<DriverSizingView> | undefined = props.sizing?.drivers.find((item: Wire<DriverSizingView>): boolean => item.lever === payload.lever);
  return (
    <>
      <h3 className="card-title">{t("sizing.cards.goal", { lever: t(`lever.name.${payload.lever}`) })}</h3>
      <ul className="list-plain small">
        {payload.factors.map(
          (proposed: Wire<GoalProposal>["factors"][number]): JSX.Element => {
            const factor: Wire<Factor> | undefined = driver?.goal.frame.factors.find((item: Wire<Factor>): boolean => item.id === proposed.factorId);
            const unit: Factor["unit"] = factor?.unit ?? "count";
            return (
              <li key={proposed.factorId}>
                {factor === undefined ? proposed.factorId : factorName(factor, t)}:{" "}
                <span className="num">
                  {formatFactor(proposed.values.pessimistic, unit, props.language)} / {formatFactor(proposed.values.base, unit, props.language)} /{" "}
                  {formatFactor(proposed.values.optimistic, unit, props.language)}
                </span>
              </li>
            );
          },
        )}
      </ul>
      {payload.settleMonths !== null && <p className="small">{t("sizing.cards.settle", { months: payload.settleMonths })}</p>}
      <p className="small">
        <span className="muted">{t("ideation.panel.soWhat")}: </span>
        {payload.rationale}
      </p>
      {payload.cites.length > 0 && <p className="small muted">{t("sizing.cards.cites", { ids: payload.cites.map((id: number): string => `#${id}`).join(", ") })}</p>}
    </>
  );
}

interface CostBodyProps {
  payload: Wire<CostProposal>;
  t: Translate;
  language: Language;
}

function CostBody(props: CostBodyProps): JSX.Element {
  const t: Translate = props.t;
  const payload: Wire<CostProposal> = props.payload;
  return (
    <>
      <h3 className="card-title">
        {payload.name} <span className="chip">{t(`sizing.costs.kind.${payload.costKind}`)}</span>
      </h3>
      <ul className="list-plain small">
        {payload.factors.map(
          (factor: Wire<Factor>): JSX.Element => {
            const values: Wire<CostProposal>["values"][number] | undefined = payload.values.find((item: Wire<CostProposal>["values"][number]): boolean => item.factorId === factor.id);
            return (
              <li key={factor.id}>
                {factor.name}:{" "}
                {values === undefined ? (
                  "—"
                ) : (
                  <span className="num">
                    {formatFactor(values.values.pessimistic, factor.unit, props.language)} / {formatFactor(values.values.base, factor.unit, props.language)} /{" "}
                    {formatFactor(values.values.optimistic, factor.unit, props.language)}
                  </span>
                )}
              </li>
            );
          },
        )}
      </ul>
      {payload.month !== null && <p className="small">{t("sizing.costs.inMonth", { month: payload.month })}</p>}
      <p className="small">
        <span className="muted">{t("ideation.panel.soWhat")}: </span>
        {payload.rationale}
      </p>
      {payload.sources.length > 0 && <Sources sources={payload.sources} t={t} />}
    </>
  );
}

interface DraftBodyProps {
  payload: Wire<SizingDraftProposal>;
  t: Translate;
}

// The draft itself shows in place on the left; the card says what's in it.
function DraftBody(props: DraftBodyProps): JSX.Element {
  const t: Translate = props.t;
  return (
    <>
      {/* i18next picks a _one or _other form from `count`, and one text has only one count:
          so the goals and the costs each get their own plural text, set into the title. */}
      <h3 className="card-title">
        {t("sizing.draft.cardTitle", {
          goals: t("sizing.draft.goalCount", { count: props.payload.goals.length }),
          costs: t("sizing.draft.costCount", { count: props.payload.costs.length }),
        })}
      </h3>
      <p className="small muted">{t("sizing.draft.cardLead")}</p>
      {props.payload.sources.length > 0 && <Sources sources={props.payload.sources} t={t} />}
    </>
  );
}

interface RolloutBodyProps {
  payload: Wire<RolloutProposal>;
  t: Translate;
}

function RolloutBody(props: RolloutBodyProps): JSX.Element {
  const t: Translate = props.t;
  return (
    <>
      <h3 className="card-title">{t("sizing.rollout.summary", { launch: props.payload.launchMonth, adoption: props.payload.adoptionMonths })}</h3>
      <p className="small">
        <span className="muted">{t("ideation.panel.soWhat")}: </span>
        {props.payload.rationale}
      </p>
      {props.payload.sources.length > 0 && <Sources sources={props.payload.sources} t={t} />}
    </>
  );
}

interface InsightBodyProps {
  payload: Wire<InsightProposal>;
  factual: boolean;
  t: Translate;
}

// An analogue, challenge or risk: the finding as the title, then what it
// means, then where it comes from.
function InsightBody(props: InsightBodyProps): JSX.Element {
  return (
    <>
      <h3 className="card-title">{props.payload.title}</h3>
      <p className="small">{props.payload.detail}</p>
      {(props.factual || props.payload.sources.length > 0) && <Sources sources={props.payload.sources} t={props.t} />}
    </>
  );
}

interface BenchmarkBodyProps {
  payload: Wire<AssumptionValuesProposal>;
  t: Translate;
  language: Language;
}

function BenchmarkBody(props: BenchmarkBodyProps): JSX.Element {
  const t: Translate = props.t;
  const payload: Wire<AssumptionValuesProposal> = props.payload;
  const sources: string[] = payload.source === "" ? [] : [`${payload.source} (${payload.date})`];
  const text: ValuesText = formattedValues(payload, t, props.language);
  return (
    <>
      <h3 className="card-title">
        {t("ideation.panel.values", { assumption: text.assumption, pessimistic: text.pessimistic, base: text.base, optimistic: text.optimistic })}
      </h3>
      <p className="small">
        <span className="muted">{t("ideation.panel.soWhat")}: </span>
        {payload.rationale}
      </p>
      <Sources sources={sources} t={t} />
    </>
  );
}

interface ValuesText {
  assumption: string;
  pessimistic: string;
  base: string;
  optimistic: string;
}

function formattedValues(payload: Wire<AssumptionValuesProposal>, t: Translate, language: Language): ValuesText {
  const unit: "brl" | "fraction" | "count" = RETENTION_TEMPLATE[payload.key].unit;
  return {
    assumption: t(`assumption.label.${payload.key}`),
    pessimistic: formatValue(payload.values.pessimistic, unit, language),
    base: formatValue(payload.values.base, unit, language),
    optimistic: formatValue(payload.values.optimistic, unit, language),
  };
}

interface SourcesProps {
  sources: string[];
  t: Translate;
}

// Found content carries its source (R3); without one, it says so.
function Sources(props: SourcesProps): JSX.Element {
  if (props.sources.length === 0) {
    return <p className="small warning">{props.t("ideation.panel.noSource")}</p>;
  }
  return (
    <ul className="list-plain small muted card-sources">
      {props.sources.map(
        (source: string, index: number): JSX.Element => (
          <li key={index}>{source}</li>
        ),
      )}
    </ul>
  );
}

interface EffectLineProps {
  effect: Wire<CardEffect>;
  t: Translate;
}

// R8: what adopting would do to payback, computed by the model.
function EffectLine(props: EffectLineProps): JSX.Element {
  const t: Translate = props.t;
  const now: string = monthText(props.effect.paybackNow, t);
  const withCard: string = monthText(props.effect.paybackWith, t);
  return (
    <p className="card-effect small">
      {props.effect.paybackNow === props.effect.paybackWith
        ? t("ideation.panel.effectSame", { now: now })
        : t("ideation.panel.effect", { now: now, with: withCard })}
    </p>
  );
}

function monthText(month: number | null, t: Translate): string {
  return month === null ? t("ideation.panel.never") : t("ideation.panel.monthShort", { month: month });
}

interface DecidedLineProps {
  suggestion: Wire<Suggestion>;
  t: Translate;
  language: Language;
}

function DecidedLine(props: DecidedLineProps): JSX.Element {
  const key: "ideation.panel.adopted" | "ideation.panel.dismissed" =
    props.suggestion.status === "accepted" ? "ideation.panel.adopted" : "ideation.panel.dismissed";
  return (
    <p className="small muted">
      {props.t(key, { name: props.suggestion.decidedBy ?? "", date: formatDate(props.suggestion.decidedOn ?? "", props.language) })}
    </p>
  );
}

interface CardActionsProps {
  card: Wire<AnalystCard>;
  userName: string;
  onDecided: () => void;
}

// Adopt (the adopter becomes the owner), adapt a benchmark's values first,
// or dismiss. Finance and finished steps see none of it (useCanEdit).
function CardActions(props: CardActionsProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [adapting, setAdapting]: State<boolean> = useState<boolean>(false);
  const [error, setError]: State<string> = useState<string>("");
  const suggestion: Wire<Suggestion> = props.card.suggestion;
  if (!canEdit) {
    return null;
  }

  async function decide(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
      setError("");
      props.onDecided();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  const canAdapt: boolean = props.card.applies && suggestion.payload.kind === "assumption-values";
  return (
    <div className="stack-tight">
      {adapting && suggestion.payload.kind === "assumption-values" ? (
        <AdaptForm
          payload={suggestion.payload}
          onAdopt={(values: Wire<ScenarioValues>): void =>
            void decide((): Promise<unknown> => adaptSuggestion(suggestion.id, props.userName, values))
          }
          onCancel={(): void => setAdapting(false)}
        />
      ) : (
        <div className="actions">
          {props.card.applies && (
            <button type="button" className="primary" onClick={(): void => void decide((): Promise<unknown> => acceptSuggestion(suggestion.id, props.userName))}>
              {t("ideation.panel.adopt")}
            </button>
          )}
          {canAdapt && (
            <button type="button" onClick={(): void => setAdapting(true)}>
              {t("ideation.panel.adapt")}
            </button>
          )}
          <button type="button" className="ghost" onClick={(): void => void decide((): Promise<unknown> => rejectSuggestion(suggestion.id))}>
            {t("ideation.panel.dismiss")}
          </button>
        </div>
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}

interface AdaptFormProps {
  payload: Wire<AssumptionValuesProposal>;
  onAdopt: (values: Wire<ScenarioValues>) => void;
  onCancel: () => void;
}

// R4: the three values, editable, in the model's units (0.007 for 0.7%).
// The server checks they're numbers in order.
function AdaptForm(props: AdaptFormProps): JSX.Element {
  const { t }: Text = useText();
  const [values, setValues]: State<Wire<ScenarioValues>> = useState<Wire<ScenarioValues>>(props.payload.values);

  function field(name: keyof Wire<ScenarioValues>): JSX.Element {
    return (
      <label className="field">
        <span>{t(`scenario.${name}`)}</span>
        <input
          value={values[name]}
          inputMode="decimal"
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setValues({ ...values, [name]: event.target.value })}
        />
      </label>
    );
  }

  return (
    <div className="stack-tight">
      <div className="adapt-fields">
        {field("pessimistic")}
        {field("base")}
        {field("optimistic")}
      </div>
      <p className="small muted">{t("assumption.valuesHint")}</p>
      <div className="actions">
        <button type="button" className="primary" onClick={(): void => props.onAdopt(values)}>
          {t("ideation.panel.adoptAdapted")}
        </button>
        <button type="button" className="ghost" onClick={props.onCancel}>
          {t("ideation.bet.cancel")}
        </button>
      </div>
    </div>
  );
}
