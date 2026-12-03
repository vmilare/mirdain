import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { ScenarioValues } from "../../../src/domain/assumption.ts";
import type { Factor, Frame } from "../../../src/domain/sizing.ts";
import type { DriverEvidenceProposal, Suggestion } from "../../../src/domain/suggestion.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import { goalFactorNode } from "../../../src/model/sizing/feature-tree.ts";
import type { AnalystCard } from "../../../src/service/card-service.ts";
import type { BreakEvenView, DriverSizingView, FactorView } from "../../../src/service/sizing-service.ts";
import { saveBandReason, saveGoal, saveTarget } from "../api.ts";
import { fromTyped, isPercent, toTyped } from "../sizing-format.ts";
import { formatDate, formatMoneyCompact } from "../format.ts";
import { driverAnchor } from "../jump.ts";
import { formatLever } from "../lever-format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text, Translate } from "../react-helpers.ts";
import type { SizingExplored } from "../sizing-what-if.ts";
import type { Drafted } from "../sizing-draft.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { BandStrip, FactorRow, FrameEditor, factorName, fromDraft } from "./SizingFields.tsx";
import type { BandMark, CitableCard } from "./SizingFields.tsx";

// One confirmed driver in value sizing (PRD 05, section R), worked in
// order: what's at stake (the model), the evidence (the analyst), the goal
// (the PM), and where it lands on the band.

export interface SizingDriverProps {
  featureId: string;
  driver: Wire<DriverSizingView>;
  targetPaybackMonth: number;
  cards: Wire<AnalystCard>[];
  explored: SizingExplored;
  // The analyst's draft laid over the screen, or null.
  drafted: Drafted | null;
  // The case month by which the goal is fully in place (launch, adoption
  // and the transition done), or null before the rollout.
  fullMonth: number | null;
  onExplore: (node: string, values: Wire<ScenarioValues> | null) => void;
  onSaved: () => void;
}

export function SizingDriver(props: SizingDriverProps): JSX.Element {
  const { t }: Text = useText();
  const driver: Wire<DriverSizingView> = props.driver;
  const evidence: EvidenceItem[] = evidenceFor(props.cards, driver.lever);
  const citable: CitableCard[] = [];
  for (const item of evidence) {
    if (item.status === "accepted") {
      citable.push({ id: item.id, title: item.payload.title });
    }
  }
  const lever: string = t(`lever.name.${driver.lever}`);
  return (
    <section id={driverAnchor(driver.lever)} className="panel stack sizing-driver">
      <div>
        <p className="eyebrow">{t("sizing.driver.eyebrow")}</p>
        <h2>
          {t("sizing.driver.title", { lever: lever })} <span className="chip">{t(`levers.direction.${driver.direction}`)}</span>
        </h2>
      </div>
      <Stake driver={driver} targetPaybackMonth={props.targetPaybackMonth} />
      <Evidence items={evidence} />
      <Goal
        fullMonth={props.fullMonth}
        featureId={props.featureId}
        driver={driver}
        citable={citable}
        explored={props.explored}
        drafted={props.drafted}
        onExplore={props.onExplore}
        onSaved={props.onSaved}
      />
    </section>
  );
}

// ---------- 1. What's at stake ----------

interface StakeProps {
  driver: Wire<DriverSizingView>;
  targetPaybackMonth: number;
}

function Stake(props: StakeProps): JSX.Element {
  const { t, language }: Text = useText();
  const driver: Wire<DriverSizingView> = props.driver;
  function format(value: string): string {
    return formatLever(value, driver.lever, language);
  }
  return (
    <div className="stack-tight">
      <h3>{t("sizing.stake.title")}</h3>
      <dl className="small stake-list">
        <div>
          <dt>{t("sizing.stake.today")}</dt>
          <dd className="num">{format(driver.today)}</dd>
        </div>
        <div>
          <dt>{t("sizing.stake.band")}</dt>
          <dd>
            <span className="num">
              {format(driver.band.low)} – {format(driver.band.high)}
            </span>
            <span className="muted"> · {driver.bandSource}</span>
          </dd>
        </div>
        {driver.prize !== null && (
          <div>
            <dt>{t("sizing.stake.prize")}</dt>
            <dd>
              {t(driver.direction === "up" ? "sizing.stake.prizeUp" : "sizing.stake.prizeDown", {
                value: format(driver.direction === "up" ? driver.band.high : driver.band.low),
                money: formatMoneyCompact(driver.prize, language),
              })}
            </dd>
          </div>
        )}
        <div>
          <dt>{t("sizing.stake.breakEven")}</dt>
          <dd>{breakEvenText(driver, props.targetPaybackMonth, t, format)}</dd>
        </div>
      </dl>
    </div>
  );
}

function breakEvenText(driver: Wire<DriverSizingView>, month: number, t: Translate, format: (value: string) => string): string {
  const breakEven: Wire<BreakEvenView> = driver.breakEven;
  switch (breakEven.kind) {
    case "needs-rollout":
      return t("sizing.stake.needsRollout");
    case "needs-costs":
      return t("sizing.stake.needsCosts");
    case "cannot-run":
      return t("sizing.stake.cannotRun");
    case "out-of-reach":
      return t("sizing.stake.outOfReach", { month: month });
    case "found": {
      const text: string = t(driver.direction === "up" ? "sizing.stake.breakEvenUp" : "sizing.stake.breakEvenDown", {
        change: format(breakEven.change),
        month: month,
      });
      return driver.breakEvenAssumesImmediate ? `${text} ${t("sizing.stake.assumesImmediate")}` : text;
    }
  }
}

// ---------- 2. Evidence ----------

interface EvidenceItem {
  id: number;
  status: Wire<Suggestion>["status"];
  payload: Wire<DriverEvidenceProposal>;
}

function evidenceFor(cards: Wire<AnalystCard>[], lever: string): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  for (const card of cards) {
    const payload: Wire<Suggestion>["payload"] = card.suggestion.payload;
    if (payload.kind === "driver-evidence" && payload.lever === lever && card.suggestion.status !== "rejected") {
      items.push({ id: card.suggestion.id, status: card.suggestion.status, payload: payload });
    }
  }
  return items;
}

interface EvidenceProps {
  items: EvidenceItem[];
}

function Evidence(props: EvidenceProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="stack-tight">
      <h3>{t("sizing.evidence.title")}</h3>
      {props.items.length === 0 && <p className="small muted">{t("sizing.evidence.none")}</p>}
      <ul className="list-plain evidence-list">
        {props.items.map(
          (item: EvidenceItem): JSX.Element => (
            <li key={item.id} className={`evidence-item${item.status === "pending" ? " is-pending" : ""}`}>
              <p className="small">
                <span className="chip">{t(`sizing.evidence.kind.${item.payload.evidenceKind}`)}</span>{" "}
                <span className="chip">{t(`sizing.evidence.strength.${item.payload.strength}`)}</span> <strong>{item.payload.title}</strong>
                {item.status === "pending" && <span className="muted"> · {t("sizing.evidence.waiting")}</span>}
              </p>
              <p className="small">{item.payload.onDriverScale}</p>
              {item.payload.quote !== "" && <p className="small muted">{t("sizing.evidence.quote", { quote: item.payload.quote })}</p>}
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

// ---------- 3. The goal ----------

interface GoalProps {
  fullMonth: number | null;
  featureId: string;
  driver: Wire<DriverSizingView>;
  citable: CitableCard[];
  explored: SizingExplored;
  drafted: Drafted | null;
  onExplore: (node: string, values: Wire<ScenarioValues> | null) => void;
  onSaved: () => void;
}

function Goal(props: GoalProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const driver: Wire<DriverSizingView> = props.driver;
  const goal: Wire<DriverSizingView>["goal"] = driver.goal;
  const [editingFrame, setEditingFrame]: State<boolean> = useState<boolean>(false);
  const [frame, setFrame]: State<Wire<Frame>> = useState<Wire<Frame>>(goal.frame);
  const [settle, setSettle]: State<string> = useState<string>(goal.settleMonths === null ? "" : String(goal.settleMonths));
  const [error, setError]: State<string> = useState<string>("");
  const draftFrame: boolean = props.drafted?.frames.has(driver.lever) === true;
  const draftSettle: boolean = props.drafted?.settle.has(driver.lever) === true;
  function format(value: string): string {
    return formatLever(value, driver.lever, language);
  }

  async function saveFrame(next: Wire<Frame> | null): Promise<void> {
    try {
      await saveGoal(props.featureId, driver.lever, next === null ? null : cleanFrame(next), goal.settleMonths, "");
      setError("");
      setEditingFrame(false);
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  async function saveSettle(): Promise<void> {
    const months: number = Number(settle);
    if (settle.trim() === "" || !Number.isInteger(months)) {
      setError(t("sizing.goal.settleNumber"));
      return;
    }
    try {
      await saveGoal(props.featureId, driver.lever, goal.frameSource === "default" ? null : cleanFrame(goal.frame), months, "");
      setError("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className="stack-tight">
      <h3>{t("sizing.goal.title")}</h3>
      <p className="frame-line">
        {goal.frame.factors.map(
          (factor: Wire<Factor>, index: number): JSX.Element => (
            <span key={factor.id}>
              {index > 0 && <span className="frame-times"> × </span>}
              <span className="chip">{factorName(factor, t)}</span>
            </span>
          ),
        )}
        <span className="frame-times"> = </span>
        <span className="small">{t("sizing.goal.across", { lever: t(`lever.name.${driver.lever}`) })}</span>
      </p>
      <p className={`small ${goal.frameSource === "default" || draftFrame ? "suggested-note" : "muted"}`}>
        {draftFrame ? t("sizing.draft.frame") : t(`sizing.goal.frameSource.${goal.frameSource}`)}
      </p>
      {canEdit && !editingFrame && !draftFrame && (
        <div className="row">
          <button type="button" className="link-button small" onClick={(): void => setEditingFrame(true)}>
            {t("sizing.goal.editFrame")}
          </button>
          {goal.frameSource !== "default" && (
            <button type="button" className="link-button small" onClick={(): void => void saveFrame(null)}>
              {t("sizing.goal.backToDefault")}
            </button>
          )}
        </div>
      )}
      {editingFrame && (
        <div className="form stack-tight">
          <FrameEditor frame={frame} resultUnit={driver.unit} onChange={setFrame} />
          <div className="row">
            <button type="button" className="primary" onClick={(): void => void saveFrame(frame)}>
              {t("sizing.goal.saveFrame")}
            </button>
            <button type="button" className="ghost" onClick={(): void => setEditingFrame(false)}>
              {t("sizing.cancel")}
            </button>
          </div>
        </div>
      )}
      <div className="settle-row">
        <label className="field">
          <span>{t("sizing.goal.settle")}</span>
          <input inputMode="numeric" value={settle} disabled={!canEdit} onChange={(event: ChangeEvent<HTMLInputElement>): void => setSettle(event.target.value)} />
        </label>
        {canEdit && String(goal.settleMonths ?? "") !== settle && (
          <button type="button" onClick={(): void => void saveSettle()}>
            {t("sizing.goal.saveSettle")}
          </button>
        )}
        <p className="small muted">
          {draftSettle && <span className="suggested-note">{t("sizing.draft.mark")} · </span>}
          {t("sizing.goal.settleHelp")}
        </p>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
      {driver.factors.map(
        (view: Wire<FactorView>): JSX.Element => (
          <FactorRow
            key={`${view.factor.id}-${view.current?.changedOn ?? ""}-${view.history.length}`}
            featureId={props.featureId}
            target={{ kind: "driver", lever: driver.lever }}
            view={view}
            drafted={props.drafted?.factors.has(goalFactorNode(driver.lever, view.factor.id)) === true}
            citable={props.citable}
            onExplore={(values: Wire<ScenarioValues> | null): void => props.onExplore(goalFactorNode(driver.lever, view.factor.id), values)}
            onSaved={props.onSaved}
          />
        ),
      )}
      <DraftReasoning driver={driver} citable={props.citable} />
      <Landing driver={driver} explored={props.explored} format={format} />
      <BandReason featureId={props.featureId} driver={driver} onSaved={props.onSaved} />
      <Target featureId={props.featureId} driver={driver} fullMonth={props.fullMonth} format={format} onSaved={props.onSaved} />
    </div>
  );
}

// ---------- The target (founder, 2026-12-02) ----------

interface TargetProps {
  featureId: string;
  driver: Wire<DriverSizingView>;
  fullMonth: number | null;
  format: (value: string) => string;
  onSaved: () => void;
}

// The value the feature commits to bring the driver to, and by when. The
// analyst suggests it; the PM sets it, from the suggestion, a scenario, or
// their own number.
function Target(props: TargetProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const driver: Wire<DriverSizingView> = props.driver;
  const target: Wire<DriverSizingView>["goal"]["target"] = driver.goal.target;
  const suggestion: { value: string; byMonth: number } | null = suggestedTarget(driver, props.fullMonth);
  const [editing, setEditing]: State<boolean> = useState<boolean>(target === null);
  const [value, setValue]: State<string> = useState<string>(firstValue(target?.value ?? suggestion?.value ?? null, driver));
  const [month, setMonth]: State<string> = useState<string>(String(target?.byMonth ?? suggestion?.byMonth ?? ""));
  const [error, setError]: State<string> = useState<string>("");

  async function save(): Promise<void> {
    const modelValue: string | null = fromTyped(value, driver.unit);
    const byMonth: number = Number(month);
    if (modelValue === null || month.trim() === "" || !Number.isInteger(byMonth)) {
      setError(t("sizing.target.numbers"));
      return;
    }
    try {
      await saveTarget(props.featureId, driver.lever, modelValue, byMonth);
      setError("");
      setEditing(false);
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function pick(text: string): void {
    setValue(toTyped(text, driver.unit));
    if (month.trim() === "" && props.fullMonth !== null) {
      setMonth(String(props.fullMonth));
    }
  }

  return (
    <div className="stack-tight sizing-target">
      <h3>{t("sizing.target.title")}</h3>
      {target !== null && (
        <p>
          <strong>
            {t("sizing.target.set", { lever: t(`lever.name.${driver.lever}`), today: props.format(driver.today), value: props.format(target.value), month: target.byMonth })}
          </strong>
          <span className="small muted"> · {t("sizing.target.by", { name: target.setBy, date: formatDate(target.setOn, language) })}</span>
        </p>
      )}
      {suggestion !== null && (target === null || editing) && (
        <p className="small suggested-note">
          {t(driver.suggestedTarget !== null ? "sizing.target.analystSuggests" : "sizing.target.baseSuggests", {
            value: props.format(suggestion.value),
            month: suggestion.byMonth,
          })}
        </p>
      )}
      {target === null && suggestion === null && <p className="small muted">{t("sizing.target.noSuggestion")}</p>}
      {canEdit && !editing && (
        <button type="button" className="link-button small" onClick={(): void => setEditing(true)}>
          {t("sizing.target.change")}
        </button>
      )}
      {canEdit && editing && (
        <div className="form stack-tight">
          {driver.landsAt !== null && (
            <div className="row">
              <span className="small muted">{t("sizing.target.pick")}</span>
              {SCENARIO_NAMES.map(
                (name: ScenarioName): JSX.Element => (
                  <button key={name} type="button" className="ghost small" onClick={(): void => pick(driver.landsAt?.[name] ?? driver.today)}>
                    {t(`scenario.${name}`)}: {props.format(driver.landsAt?.[name] ?? driver.today)}
                  </button>
                ),
              )}
            </div>
          )}
          <div className="adapt-fields">
            <label className="field">
              <span>{t("sizing.target.value")}</span>
              <span className="with-suffix">
                <input inputMode="decimal" value={value} onChange={(event: ChangeEvent<HTMLInputElement>): void => setValue(event.target.value)} />
                {isPercent(driver.unit) ? "%" : ""}
              </span>
            </label>
            <label className="field">
              <span>{t("sizing.target.month")}</span>
              <input inputMode="numeric" value={month} onChange={(event: ChangeEvent<HTMLInputElement>): void => setMonth(event.target.value)} />
            </label>
          </div>
          <div className="row">
            <button type="button" className="primary" onClick={(): void => void save()}>
              {t("sizing.target.save")}
            </button>
            {target !== null && (
              <button type="button" className="ghost" onClick={(): void => setEditing(false)}>
                {t("sizing.cancel")}
              </button>
            )}
          </div>
          {error !== "" && <p className="error small">{error}</p>}
        </div>
      )}
    </div>
  );
}

// The analyst's suggestion; without one, the base scenario once in place.
function suggestedTarget(driver: Wire<DriverSizingView>, fullMonth: number | null): { value: string; byMonth: number } | null {
  if (driver.suggestedTarget !== null) {
    return { value: driver.suggestedTarget.value, byMonth: driver.suggestedTarget.byMonth };
  }
  if (driver.landsAt !== null && fullMonth !== null) {
    return { value: driver.landsAt.base, byMonth: fullMonth };
  }
  return null;
}

function firstValue(value: string | null, driver: Wire<DriverSizingView>): string {
  return value === null ? "" : toTyped(value, driver.unit);
}

interface DraftReasoningProps {
  driver: Wire<DriverSizingView>;
  citable: CitableCard[];
}

// Once per goal, folded: why the analyst drafted these values, and the
// evidence they rest on.
function DraftReasoning(props: DraftReasoningProps): JSX.Element | null {
  const { t }: Text = useText();
  const kept: Wire<FactorView>[] = props.driver.factors.filter((view: Wire<FactorView>): boolean => view.current !== null && fromDraft(view.current.reason));
  if (kept.length === 0) {
    return null;
  }
  const cites: number[] = [];
  for (const view of kept) {
    for (const id of view.current?.cites ?? []) {
      if (!cites.includes(id)) {
        cites.push(id);
      }
    }
  }
  const reasoning: string = props.driver.goal.reason;
  return (
    <details className="draft-reasoning small">
      <summary>{t("sizing.goal.whyThese")}</summary>
      {reasoning !== "" && reasoning !== "Target set" && <p>{reasoning}</p>}
      {cites.length > 0 && (
        <ul className="list-plain">
          {cites.map(
            (id: number): JSX.Element => (
              <li key={id}>· {props.citable.find((card: CitableCard): boolean => card.id === id)?.title ?? `#${id}`}</li>
            ),
          )}
        </ul>
      )}
    </details>
  );
}

// The frame as the server takes it: the editor's markers cleared.
function cleanFrame(frame: Wire<Frame>): Frame {
  const factors: Factor[] = [];
  for (const factor of frame.factors) {
    factors.push({ id: factor.id, name: factor.name.trim(), unit: factor.unit, why: factor.why === "new" ? "" : factor.why });
  }
  return { factors: factors };
}

// ---------- Where it lands ----------

interface LandingProps {
  driver: Wire<DriverSizingView>;
  explored: SizingExplored;
  format: (value: string) => string;
}

// The goal once in place, across the product, in each scenario, on the
// band. Saved values only: the server computed them (typed values move the
// result strip and the scenarios above).
function Landing(props: LandingProps): JSX.Element | null {
  const { t }: Text = useText();
  const driver: Wire<DriverSizingView> = props.driver;
  if (driver.change === null || driver.landsAt === null) {
    return <BandStrip low={driver.band.low} high={driver.band.high} today={driver.today} marks={[]} format={props.format} />;
  }
  const landsAt: Wire<ScenarioValues> = driver.landsAt;
  const change: Wire<ScenarioValues> = driver.change;
  const marks: BandMark[] = [];
  for (const name of SCENARIO_NAMES) {
    marks.push({ label: t(`scenario.${name}`), value: landsAt[name] });
  }
  return (
    <div className="stack-tight">
      <BandStrip low={driver.band.low} high={driver.band.high} today={driver.today} marks={marks} format={props.format} />
      <table className="scenarios-table small">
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
            <th scope="row">{t("sizing.goal.changeRow")}</th>
            {SCENARIO_NAMES.map(
              (name: ScenarioName): JSX.Element => (
                <td key={name} className="num">
                  {driver.direction === "up" ? "+" : "−"}
                  {props.format(change[name])}
                </td>
              ),
            )}
          </tr>
          <tr>
            <th scope="row">{t("sizing.goal.landsRow")}</th>
            {SCENARIO_NAMES.map(
              (name: ScenarioName): JSX.Element => (
                <td key={name} className={`num${driver.bandPlaces?.[name] === "beyond" ? " beyond-band" : ""}`}>
                  {props.format(landsAt[name])}
                  {driver.bandPlaces?.[name] === "beyond" && <span className="small"> {t("sizing.goal.beyond")}</span>}
                </td>
              ),
            )}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// ---------- Beyond the band ----------

interface BandReasonProps {
  featureId: string;
  driver: Wire<DriverSizingView>;
  onSaved: () => void;
}

function BandReason(props: BandReasonProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const places: Wire<DriverSizingView>["bandPlaces"] = props.driver.bandPlaces;
  const beyond: boolean = places !== null && (places.pessimistic === "beyond" || places.base === "beyond" || places.optimistic === "beyond");
  if (!beyond) {
    return null;
  }

  async function save(): Promise<void> {
    try {
      await saveBandReason(props.featureId, props.driver.lever, reason);
      setError("");
      setReason("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className="notice warning-notice stack-tight">
      <p className="small">{t("sizing.band.beyond")}</p>
      {props.driver.goal.bandReason !== null && <blockquote className="decision-quote small">{props.driver.goal.bandReason}</blockquote>}
      {canEdit && (
        <>
          <label className="small">
            {t("sizing.band.why")}
            <textarea rows={2} value={reason} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setReason(event.target.value)} />
          </label>
          <div className="row">
            <button type="button" disabled={reason.trim() === ""} onClick={(): void => void save()}>
              {t("sizing.band.save")}
            </button>
          </div>
        </>
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}
