import { useEffect, useMemo, useState } from "react";
import type { PaybackTarget } from "../../../src/domain/company-goals.ts";
import type { ChangeEvent, JSX } from "react";
import type { ScenarioValues } from "../../../src/domain/assumption.ts";
import type { CostKind, Frame } from "../../../src/domain/sizing.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import type { FeatureOutcome } from "../../../src/model/sizing/feature-case.ts";
import { costFactorNode } from "../../../src/model/sizing/feature-tree.ts";
import type { AnalystCard } from "../../../src/service/card-service.ts";
import type { CostView, DriverSizingView, FactorView, SizingResults, SizingView } from "../../../src/service/sizing-service.ts";
import { addCost, fetchCards, fetchSizing, fetchSizingResults, keepDraft, rejectSuggestion, removeCost, saveRollout } from "../api.ts";
import type { SizingDraftProposal } from "../../../src/domain/suggestion.ts";
import type { SizingTarget } from "../../../src/domain/sizing.ts";
import type { NodeId } from "../../../src/model/engine/tree.ts";
import { applyDraft, withLiveLanding } from "../sizing-draft.ts";
import type { Drafted } from "../sizing-draft.ts";
import { formatDate, formatMoneyCompact, formatPercent } from "../format.ts";
import { ANCHORS } from "../jump.ts";
import type { Language } from "../i18n.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text, Translate } from "../react-helpers.ts";
import { paybackTargetText } from "./goal-views.tsx";
import { runSizingWhatIf } from "../sizing-what-if.ts";
import type { SizingExplored } from "../sizing-what-if.ts";
import type { Wire } from "../wire.ts";
import { AnalystConversation } from "./AnalystConversation.tsx";
import { AnalystPanel } from "./AnalystPanel.tsx";
import { describeError } from "./form-helpers.tsx";
import { FactorRow, FrameEditor } from "./SizingFields.tsx";
import type { CitableCard } from "./SizingFields.tsx";
import { SizingDriver } from "./SizingDriver.tsx";

// Value sizing, goals with evidence (PRD 05, section R). Left: the result
// strip, the rollout, one panel per confirmed driver, the costs and the
// three scenarios. Right: the analyst's cards. Typing a value reruns the
// model in the browser (sizing-what-if.ts); every number is the model's.

export interface ValueSizingScreenProps {
  featureId: string;
  user: Wire<User>;
  // Something was kept or decided: the journey checks again.
  onChanged: () => void;
}

export function ValueSizingScreen(props: ValueSizingScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const [explored, setExplored]: State<SizingExplored> = useState<SizingExplored>(new Map());
  const key: string = `${props.featureId}:${round}`;
  const sizing: Loaded<Wire<SizingView>> = useLoader((): Promise<Wire<SizingView>> => fetchSizing(props.featureId), `sizing:${key}`);
  const results: Loaded<Wire<SizingResults> | null> = useLoader((): Promise<Wire<SizingResults> | null> => fetchSizingResults(props.featureId), `sizing-results:${key}`);
  const cards: Loaded<Wire<AnalystCard[]>> = useLoader((): Promise<Wire<AnalystCard[]>> => fetchCards(props.featureId), `cards:${key}`);

  // The analyst's first draft, if one waits: laid over the saved sizing so
  // the PM sees it in place and the model runs on it (sizing-draft.ts).
  const draftCard: Wire<AnalystCard> | null = pendingDraft(cards.data ?? []);
  // The draft's costs the PM unticked (by position in the draft).
  const [skippedCosts, setSkippedCosts]: State<Set<number>> = useState<Set<number>>(new Set());
  const drafted: Drafted | null = useMemo((): Drafted | null => {
    if (sizing.data === null || draftCard === null || draftCard.suggestion.payload.kind !== "sizing-draft") {
      return null;
    }
    return applyDraft(sizing.data, draftCard.suggestion.payload, skippedCosts);
  }, [sizing.data, draftCard, skippedCosts]);

  function toggleDraftCost(index: number): void {
    const next: Set<number> = new Set(skippedCosts);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    setSkippedCosts(next);
  }
  const shown: Wire<SizingView> | null = drafted?.view ?? sizing.data;

  // Reruns the model only when the view on screen or the typed values change.
  const live: Record<ScenarioName, FeatureOutcome> | null = useMemo((): Record<ScenarioName, FeatureOutcome> | null => {
    if (shown === null) {
      return null;
    }
    return runSizingWhatIf(shown, explored, drafted?.skipped ?? new Set<string>());
  }, [shown, explored, drafted]);

  // Claude proposes from the PM's own Claude, outside this page, so the page
  // checks for new proposals every few seconds and shows them. While the PM
  // is typing values, it waits and offers a button instead: reloading would
  // throw their typing away.
  const [newProposals, setNewProposals]: State<boolean> = useState<boolean>(false);
  const seen: string = signatureOf(cards.data);
  useEffect((): (() => void) => {
    const timer: number = window.setInterval((): void => {
      fetchCards(props.featureId)
        .then((latest: Wire<AnalystCard[]>): void => {
          if (cards.data === null || signatureOf(latest) === seen) {
            return;
          }
          if (explored.size === 0) {
            setRound((previous: number): number => previous + 1);
          } else {
            setNewProposals(true);
          }
        })
        .catch((): void => {
          // A missed check is caught by the next one.
        });
    }, POLL_MS);
    return (): void => window.clearInterval(timer);
  }, [props.featureId, seen, explored.size, cards.data]);

  // The analyst finished a run: show what it sent, unless the PM is typing.
  function analystFinished(): void {
    if (explored.size === 0) {
      setRound((previous: number): number => previous + 1);
    } else {
      setNewProposals(true);
    }
  }

  function changed(): void {
    setNewProposals(false);
    setExplored(new Map());
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  // A new Map each time: React compares state by identity.
  function explore(node: string, values: Wire<ScenarioValues> | null): void {
    const next: SizingExplored = new Map(explored);
    if (values === null) {
      next.delete(node);
    } else {
      next.set(node, values);
    }
    setExplored(next);
  }

  if (sizing.error !== null) {
    return <p className="error">{t("app.error", { message: sizing.error })}</p>;
  }
  if (sizing.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const view: Wire<SizingView> = withLiveLanding(shown ?? sizing.data, explored);
  const allCards: Wire<AnalystCard>[] = cards.data ?? [];
  return (
    <div className="ideation">
      <div className="ideation-case stack">
        <SizingStrip live={live} target={view.paybackTarget} horizon={view.horizonMonths} exploring={explored.size > 0} onReset={(): void => setExplored(new Map())} />
        {newProposals && (
          <p className="notice small row">
            {t("sizing.newProposals")}{" "}
            <button type="button" className="link-button small" onClick={changed}>
              {t("sizing.showProposals")}
            </button>
          </p>
        )}
        {draftCard !== null && drafted !== null && (
          <DraftBanner card={draftCard} drafted={drafted} explored={explored} skippedCosts={skippedCosts} userName={props.user.name} onDecided={changed} />
        )}
        <p className="notice small">{t("sizing.lead")}</p>
        <RolloutPanel key={`rollout-${round}-${drafted?.rollout === true ? "draft" : "saved"}`} featureId={props.featureId} view={view} drafted={drafted?.rollout === true} onSaved={changed} />
        {view.drivers.map(
          (driver: Wire<DriverSizingView>): JSX.Element => (
            <SizingDriver
              key={`${driver.lever}-${round}-${draftCard?.suggestion.id ?? 0}`}
              featureId={props.featureId}
              driver={driver}
              targetPaybackMonth={view.paybackTarget.month}
              cards={allCards}
              explored={explored}
              drafted={drafted}
              fullMonth={fullMonthOf(view, driver)}
              onExplore={explore}
              onSaved={changed}
            />
          ),
        )}
        <CostsPanel featureId={props.featureId} view={view} round={round} drafted={drafted} onToggleDraftCost={toggleDraftCost} onExplore={explore} onSaved={changed} />
        <SizingScenarios live={live} results={drafted === null ? results.data : null} horizon={view.horizonMonths} />
      </div>
      <div className="ideation-side stack">
        <AnalystConversation featureId={props.featureId} onFinished={analystFinished} />
        <AnalystPanel cards={allCards} userName={props.user.name} sizing={view} onDecided={changed} />
      </div>
    </div>
  );
}

const POLL_MS: number = 5000;

// "draft3" → 3: a drafted cost's position in the draft.
function draftIndexOf(costId: string): number {
  return Number(costId.slice("draft".length));
}

// The case month by which a driver's goal is fully in place: launch, then
// adoption and the new behaviour's transition both complete (a ramp of n
// months reaches 1 in its n-th month).
function fullMonthOf(view: Wire<SizingView>, driver: Wire<DriverSizingView>): number | null {
  if (view.rollout === null) {
    return null;
  }
  const longest: number = Math.max(view.rollout.adoptionMonths, driver.goal.settleMonths ?? 0, 1);
  return Math.min(view.rollout.launchMonth + longest - 1, view.horizonMonths);
}

// What changed in the analyst's cards: their ids and statuses.
function signatureOf(cards: Wire<AnalystCard[]> | null): string {
  if (cards === null) {
    return "";
  }
  const parts: string[] = [];
  for (const card of cards) {
    parts.push(`${card.suggestion.id}:${card.suggestion.status}`);
  }
  return parts.join(",");
}

// The newest draft still waiting for the PM, if any.
function pendingDraft(cards: Wire<AnalystCard>[]): Wire<AnalystCard> | null {
  let found: Wire<AnalystCard> | null = null;
  for (const card of cards) {
    if (card.kind === "draft" && card.suggestion.status === "pending" && (found === null || card.suggestion.id > found.suggestion.id)) {
      found = card;
    }
  }
  return found;
}

// ---------- The analyst's draft ----------

interface DraftBannerProps {
  card: Wire<AnalystCard>;
  drafted: Drafted;
  explored: SizingExplored;
  skippedCosts: Set<number>;
  userName: string;
  onDecided: () => void;
}

// What the draft is, and the PM's two choices: keep it with what they
// changed, or dismiss it. Keeping fills only what they haven't set.
function DraftBanner(props: DraftBannerProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");
  const payload: Wire<AnalystCard>["suggestion"]["payload"] = props.card.suggestion.payload;
  const draft: Wire<SizingDraftProposal> | null = payload.kind === "sizing-draft" ? payload : null;

  async function keep(): Promise<void> {
    const overrides: { target: SizingTarget; factorId: string; values: Wire<ScenarioValues> }[] = [];
    for (const [node, values] of props.explored) {
      const place: { target: SizingTarget; factorId: string } | undefined = props.drafted.factors.get(node);
      if (place !== undefined) {
        overrides.push({ target: place.target, factorId: place.factorId, values: values });
      }
    }
    try {
      await keepDraft(props.card.suggestion.id, props.userName, overrides, Array.from(props.skippedCosts));
      setError("");
      props.onDecided();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  async function dismiss(): Promise<void> {
    try {
      await rejectSuggestion(props.card.suggestion.id);
      props.onDecided();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <section className="panel suggestion draft-banner stack-tight">
      <p className="eyebrow">
        <span className="ai-mark" aria-hidden="true">
          ✦
        </span>{" "}
        {t("sizing.draft.eyebrow", { who: props.card.suggestion.proposedBy, date: formatDate(props.card.suggestion.createdOn, language) })}
      </p>
      <h2>{t("sizing.draft.title")}</h2>
      <p className="small">{t("sizing.draft.lead")}</p>
      {draft !== null && (
        <p className="small">
          <span className="muted">{t("ideation.panel.soWhat")}: </span>
          {draft.rationale}
        </p>
      )}
      {canEdit && (
        <div className="actions">
          <button type="button" className="primary" onClick={(): void => void keep()}>
            {props.explored.size > 0 ? t("sizing.draft.keepChanged") : t("sizing.draft.keep")}
          </button>
          <button type="button" className="ghost" onClick={(): void => void dismiss()}>
            {t("sizing.draft.dismiss")}
          </button>
        </div>
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}

// ---------- The result strip ----------

interface SizingStripProps {
  live: Record<ScenarioName, FeatureOutcome> | null;
  target: Wire<PaybackTarget>;
  horizon: number;
  exploring: boolean;
  onReset: () => void;
}

// Always in view: the base scenario's change in net profit and its payback
// against the bar.
function SizingStrip(props: SizingStripProps): JSX.Element {
  const { t, language }: Text = useText();
  if (props.live === null) {
    return (
      <section className="result-strip">
        <p className="small">{t("sizing.strip.notYet")}</p>
      </section>
    );
  }
  const base: FeatureOutcome = props.live.base;
  return (
    <section className={`result-strip${props.exploring ? " is-exploring" : ""}`} aria-live="polite">
      <div className="strip-item">
        <span className="eyebrow">{t("sizing.strip.netProfit", { months: props.horizon })}</span>
        <strong className="num">{formatMoneyCompact(base.netImpactAtHorizon.toString(), language)}</strong>
      </div>
      <div className="strip-item">
        <span className="eyebrow">{t("ideation.strip.payback")}</span>
        <strong>{paybackText(base.paybackMonth, props.horizon, t)}</strong>
        <span className="small">{targetText(base.paybackMonth, props.target, t, language)}</span>
      </div>
      {props.exploring && (
        <div className="strip-item strip-exploring">
          <span className="small">{t("ideation.strip.exploring")}</span>
          <button type="button" className="ghost" onClick={props.onReset}>
            {t("ideation.strip.reset")}
          </button>
        </div>
      )}
    </section>
  );
}

function paybackText(month: number | null, horizon: number, t: Translate): string {
  return month === null ? t("ideation.strip.noPayback", { months: horizon }) : t("ideation.strip.paybackMonth", { month: month });
}

// Against the company's timeframe (the main goal's month), written, not
// only coloured.
function targetText(month: number | null, target: Wire<PaybackTarget>, t: Translate, language: Language): string {
  const by: string = t("ideation.strip.target", { target: paybackTargetText(target, t, language) });
  if (month === null) {
    return `${by} · ${t("ideation.strip.missesNever")}`;
  }
  if (month <= target.month) {
    return `${by} · ${t("ideation.strip.meets")}`;
  }
  return `${by} · ${t("ideation.strip.misses", { count: month - target.month })}`;
}

// ---------- The rollout ----------

interface RolloutPanelProps {
  featureId: string;
  view: Wire<SizingView>;
  // The rollout on screen is the analyst's draft, not yet kept.
  drafted: boolean;
  onSaved: () => void;
}

// When the feature launches and how fast it reaches its users: the PM's
// call, no default (founder, 2026-12-02).
function RolloutPanel(props: RolloutPanelProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const rollout: Wire<SizingView>["rollout"] = props.view.rollout;
  const [editing, setEditing]: State<boolean> = useState<boolean>(rollout === null);
  const draftClass: string = props.drafted ? " is-draft" : "";
  const [launch, setLaunch]: State<string> = useState<string>(rollout === null ? "" : String(rollout.launchMonth));
  const [adoption, setAdoption]: State<string> = useState<string>(rollout === null ? "" : String(rollout.adoptionMonths));
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  async function save(): Promise<void> {
    const launchMonth: number = Number(launch);
    const adoptionMonths: number = Number(adoption);
    if (launch.trim() === "" || adoption.trim() === "" || !Number.isInteger(launchMonth) || !Number.isInteger(adoptionMonths)) {
      setError(t("sizing.rollout.wholeMonths"));
      return;
    }
    try {
      await saveRollout(props.featureId, launchMonth, adoptionMonths, reason);
      setError("");
      setReason("");
      setEditing(false);
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <section id={ANCHORS.rollout} className="panel stack-tight">
      <div>
        <h2>{t("sizing.rollout.title")}</h2>
        <p className="small muted">{t("sizing.rollout.lead")}</p>
      </div>
      {rollout !== null && (
        <p className={`drafted-value${draftClass}`}>
          {t("sizing.rollout.summary", { launch: rollout.launchMonth, adoption: rollout.adoptionMonths })}
          <span className="small muted">
            {" "}
            · {props.drafted ? t("sizing.draft.mark") : t("sizing.rollout.by", { name: rollout.changedBy, date: formatDate(rollout.changedOn, language) })}
          </span>
        </p>
      )}
      {canEdit && !editing && (
        <button type="button" className="link-button small" onClick={(): void => setEditing(true)}>
          {t("sizing.rollout.change")}
        </button>
      )}
      {canEdit && editing && (
        <div className="form stack-tight">
          <div className="adapt-fields">
            <label className="field">
              <span>{t("sizing.rollout.launch")}</span>
              <input inputMode="numeric" value={launch} onChange={(event: ChangeEvent<HTMLInputElement>): void => setLaunch(event.target.value)} />
            </label>
            <label className="field">
              <span>{t("sizing.rollout.adoption")}</span>
              <input inputMode="numeric" value={adoption} onChange={(event: ChangeEvent<HTMLInputElement>): void => setAdoption(event.target.value)} />
            </label>
          </div>
          <p className="small muted">{t("sizing.rollout.help", { months: props.view.horizonMonths })}</p>
          <label>
            {t("sizing.rollout.reason")}
            <textarea rows={2} value={reason} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setReason(event.target.value)} />
          </label>
          <div className="row">
            <button type="button" className="primary" onClick={(): void => void save()}>
              {t("sizing.rollout.save")}
            </button>
            {rollout !== null && (
              <button type="button" className="ghost" onClick={(): void => setEditing(false)}>
                {t("sizing.cancel")}
              </button>
            )}
          </div>
          {error !== "" && <p className="error small">{error}</p>}
        </div>
      )}
    </section>
  );
}

// ---------- The costs ----------

interface CostsPanelProps {
  featureId: string;
  view: Wire<SizingView>;
  round: number;
  drafted: Drafted | null;
  onToggleDraftCost: (index: number) => void;
  onExplore: (node: string, values: Wire<ScenarioValues> | null) => void;
  onSaved: () => void;
}

function CostsPanel(props: CostsPanelProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [adding, setAdding]: State<boolean> = useState<boolean>(false);
  return (
    <section id={ANCHORS.costs} className="panel stack">
      <div>
        <h2>{t("sizing.costs.title")}</h2>
        <p className="small muted">{t("sizing.costs.lead")}</p>
      </div>
      {props.view.costs.length === 0 && <p className="small warning">{t("sizing.costs.none")}</p>}
      {props.view.costs.map(
        (cost: Wire<CostView>): JSX.Element => (
          <CostLineView
            key={`${cost.line.id}-${props.round}`}
            featureId={props.featureId}
            cost={cost}
            drafted={props.drafted?.costs.has(cost.line.id) === true}
            included={props.drafted?.skipped.has(cost.line.id) !== true}
            onToggleInclude={(): void => props.onToggleDraftCost(draftIndexOf(cost.line.id))}
            draftedFactors={props.drafted?.factors ?? new Map()}
            onExplore={props.onExplore}
            onSaved={props.onSaved}
          />
        ),
      )}
      {canEdit && !adding && (
        <button type="button" onClick={(): void => setAdding(true)}>
          {t("sizing.costs.add")}
        </button>
      )}
      {adding && (
        <NewCost
          featureId={props.featureId}
          horizon={props.view.horizonMonths}
          onDone={(): void => {
            setAdding(false);
            props.onSaved();
          }}
          onCancel={(): void => setAdding(false)}
        />
      )}
    </section>
  );
}

interface CostLineViewProps {
  featureId: string;
  cost: Wire<CostView>;
  // A line from the analyst's draft, not yet kept; the PM decides whether
  // it's in.
  drafted: boolean;
  included: boolean;
  onToggleInclude: () => void;
  draftedFactors: Map<NodeId, { target: SizingTarget; factorId: string }>;
  onExplore: (node: string, values: Wire<ScenarioValues> | null) => void;
  onSaved: () => void;
}

function CostLineView(props: CostLineViewProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");
  const line: Wire<CostView>["line"] = props.cost.line;
  const none: CitableCard[] = [];

  async function remove(): Promise<void> {
    try {
      await removeCost(props.featureId, line.id, "");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className={`cost-line stack-tight${props.drafted ? " is-draft" : ""}${props.included ? "" : " is-left-out"}`}>
      <div className="factor-head">
        <h3>
          {line.name} <span className="chip">{t(`sizing.costs.kind.${line.kind}`)}</span>
          {line.month !== null && <span className="small muted"> · {t("sizing.costs.inMonth", { month: line.month })}</span>}
          {props.drafted && <span className="small suggested-note"> · {t("sizing.draft.mark")}</span>}
          {line.kind === "monthly" && (line.month !== null || line.endMonth !== null) && (
            <span className="small muted"> · {t("sizing.costs.months", { from: line.month ?? 1, until: line.endMonth ?? 36 })}</span>
          )}
        </h3>
        {props.drafted && canEdit && (
          <label className="small check">
            <input type="checkbox" checked={props.included} onChange={props.onToggleInclude} /> {t("sizing.draft.include")}
          </label>
        )}
        {canEdit && !props.drafted && (
          <button type="button" className="ghost small" onClick={(): void => void remove()}>
            {t("sizing.costs.remove")}
          </button>
        )}
      </div>
      {props.included &&
        props.cost.factors.map(
        (view: Wire<FactorView>): JSX.Element => (
          <FactorRow
            key={`${view.factor.id}-${view.history.length}`}
            featureId={props.featureId}
            target={{ kind: "cost", id: line.id }}
            view={view}
            drafted={props.draftedFactors.has(costFactorNode(line.id, view.factor.id))}
            citable={none}
            onExplore={(values: Wire<ScenarioValues> | null): void => props.onExplore(costFactorNode(line.id, view.factor.id), values)}
            onSaved={props.onSaved}
          />
        ),
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}

interface NewCostProps {
  featureId: string;
  horizon: number;
  onDone: () => void;
  onCancel: () => void;
}

const COST_KINDS: CostKind[] = ["monthly", "per-customer", "one-off"];

// A cost line's name, kind and frame; its values are set on the line once
// it's there.
function NewCost(props: NewCostProps): JSX.Element {
  const { t }: Text = useText();
  const [name, setName]: State<string> = useState<string>("");
  const [kind, setKind]: State<CostKind> = useState<CostKind>("monthly");
  const [month, setMonth]: State<string> = useState<string>("1");
  const [endMonth, setEndMonth]: State<string> = useState<string>("");
  const [frame, setFrame]: State<Wire<Frame>> = useState<Wire<Frame>>(frameFor("monthly", t));
  const [error, setError]: State<string> = useState<string>("");

  function pickKind(text: string): void {
    const next: CostKind = costKindOf(text);
    setKind(next);
    setFrame(frameFor(next, t));
  }

  async function save(): Promise<void> {
    try {
      await addCost(props.featureId, {
        name: name,
        kind: kind,
        frame: cleanFrame(frame),
        month: kind === "per-customer" ? null : Number(month),
        endMonth: kind === "monthly" && endMonth.trim() !== "" ? Number(endMonth) : null,
        reason: "",
      });
      setError("");
      props.onDone();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className="form stack-tight">
      <div className="adapt-fields">
        <label className="field">
          <span>{t("sizing.costs.name")}</span>
          <input value={name} placeholder={t("sizing.costs.namePlaceholder")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>{t("sizing.costs.kindLabel")}</span>
          <select value={kind} onChange={(event: ChangeEvent<HTMLSelectElement>): void => pickKind(event.target.value)}>
            {COST_KINDS.map(
              (option: CostKind): JSX.Element => (
                <option key={option} value={option}>
                  {t(`sizing.costs.kind.${option}`)}
                </option>
              ),
            )}
          </select>
        </label>
        {kind !== "per-customer" && (
          <label className="field">
            <span>{kind === "monthly" ? t("sizing.costs.firstMonth") : t("sizing.costs.month")}</span>
            <input inputMode="numeric" value={month} onChange={(event: ChangeEvent<HTMLInputElement>): void => setMonth(event.target.value)} />
          </label>
        )}
        {kind === "monthly" && (
          <label className="field">
            <span>{t("sizing.costs.lastMonth")}</span>
            <input inputMode="numeric" value={endMonth} placeholder={t("sizing.costs.toTheEnd")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setEndMonth(event.target.value)} />
          </label>
        )}
      </div>
      <p className="small muted">{t(`sizing.costs.help.${kind}`, { months: props.horizon })}</p>
      {kind !== "one-off" && <FrameEditor frame={frame} resultUnit="brl" onChange={setFrame} />}
      <div className="row">
        <button type="button" className="primary" onClick={(): void => void save()}>
          {t("sizing.costs.save")}
        </button>
        <button type="button" className="ghost" onClick={props.onCancel}>
          {t("sizing.cancel")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}

// One amount for a monthly or one-off cost; for a cost per customer, who
// uses it × what each costs a month, to adapt.
function frameFor(kind: CostKind, t: Translate): Wire<Frame> {
  if (kind === "monthly") {
    return {
      factors: [
        { id: "people", name: t("sizing.costs.defaultPeople"), unit: "count", why: "" },
        { id: "dedication", name: t("sizing.costs.defaultDedication"), unit: "share", why: "" },
        { id: "hours", name: t("sizing.costs.defaultHours"), unit: "count", why: "" },
        { id: "costPerHour", name: t("sizing.costs.defaultCostPerHour"), unit: "brl", why: "" },
      ],
    };
  }
  if (kind === "per-customer") {
    return {
      factors: [
        { id: "users", name: t("sizing.costs.defaultUsers"), unit: "share", why: "" },
        { id: "costPerUser", name: t("sizing.costs.defaultCostPerUser"), unit: "brl", why: "" },
      ],
    };
  }
  return { factors: [{ id: "amount", name: t("sizing.costs.defaultAmount"), unit: "brl", why: "" }] };
}

function costKindOf(text: string): CostKind {
  for (const kind of COST_KINDS) {
    if (kind === text) {
      return kind;
    }
  }
  return "monthly";
}

function cleanFrame(frame: Wire<Frame>): Frame {
  const factors: Frame["factors"] = [];
  for (const factor of frame.factors) {
    factors.push({ id: factor.id, name: factor.name.trim(), unit: factor.unit, why: factor.why === "new" ? "" : factor.why });
  }
  return { factors: factors };
}

// ---------- The three scenarios ----------

interface SizingScenariosProps {
  live: Record<ScenarioName, FeatureOutcome> | null;
  results: Wire<SizingResults> | null;
  horizon: number;
}

// Payback and the change in net profit, live; the value (DCF, EV/Sales)
// from the saved case, when the company has its valuation settings.
function SizingScenarios(props: SizingScenariosProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const live: Record<ScenarioName, FeatureOutcome> | null = props.live;
  if (live === null) {
    return null;
  }
  const valuation: Wire<SizingResults>["valuation"] | null = props.results?.valuation ?? null;
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("ideation.scenarios.title")}</h2>
        <p className="small muted">{t("sizing.scenarios.sub")}</p>
      </div>
      <div className="table-scroll">
        <table className="scenarios-table">
          <thead>
            <tr>
              <th scope="col" />
              {SCENARIO_NAMES.map(
                (name: ScenarioName): JSX.Element => (
                  <th key={name} scope="col" className="num">
                    {t(`scenario.${name}`)}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{t("ideation.scenarios.payback")}</th>
              {SCENARIO_NAMES.map(
                (name: ScenarioName): JSX.Element => (
                  <td key={name} className="num">
                    {paybackText(live[name].paybackMonth, props.horizon, t)}
                  </td>
                ),
              )}
            </tr>
            <tr>
              <th scope="row">{t("sizing.strip.netProfit", { months: props.horizon })}</th>
              {SCENARIO_NAMES.map(
                (name: ScenarioName): JSX.Element => (
                  <td key={name} className="num">
                    {formatMoneyCompact(live[name].netImpactAtHorizon.toString(), language)}
                  </td>
                ),
              )}
            </tr>
            {props.results !== null && valuation !== null && (
              <>
                <tr>
                  <th scope="row">{t("ideation.scenarios.dcf")}</th>
                  {SCENARIO_NAMES.map(
                    (name: ScenarioName): JSX.Element => (
                      <td key={name} className="num">
                        {formatMoneyCompact(props.results?.scenarios[name].value?.presentValue ?? "0", language)}
                      </td>
                    ),
                  )}
                </tr>
                <tr>
                  <th scope="row">{t("ideation.scenarios.evSales")}</th>
                  {SCENARIO_NAMES.map(
                    (name: ScenarioName): JSX.Element => (
                      <td key={name} className="num">
                        {formatMoneyCompact(props.results?.scenarios[name].value?.evSalesValue ?? "0", language)}
                      </td>
                    ),
                  )}
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
      <p className="small muted">
        {valuation === null
          ? t("ideation.scenarios.noValuation")
          : t("ideation.scenarios.valuation", {
              rate: formatPercent(valuation.annualDiscountRate, language),
              multiple: valuation.evSalesMultiple,
              name: valuation.setBy,
              date: formatDate(valuation.setOn, language),
              source: valuation.source,
            })}
      </p>
    </section>
  );
}
