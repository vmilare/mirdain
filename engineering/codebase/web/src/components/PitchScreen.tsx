import { useState } from "react";
import type { ChangeEvent, JSX, ReactNode } from "react";
import type { CompanyGoal } from "../../../src/domain/company-goals.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { Insight } from "../../../src/domain/suggestion.ts";
import type { GapItem } from "../../../src/domain/missing.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { FeatureGoals, GoalEffectCell } from "../../../src/service/company-goals-service.ts";
import type { PitchContent, PitchEvidence, PitchView } from "../../../src/service/pitch-service.ts";
import type { CostView, DriverSizingView, FactorView, SizingResults } from "../../../src/service/sizing-service.ts";
import { fetchPitch, freezePitch, pitchWorkbookUrl } from "../api.ts";
import { formatDate, formatMoneyCompact } from "../format.ts";
import { ANCHORS } from "../jump.ts";
import { formatLever } from "../lever-format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text, Translate } from "../react-helpers.ts";
import { formatFactor } from "../sizing-format.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { factorName, justificationOf } from "./SizingFields.tsx";
import { ForecastPanel } from "./ForecastPanel.tsx";
import { AlignmentChip, GoalTitle, paybackTargetText } from "./goal-views.tsx";

// The product pitch (PRD 06): the case as one story for the CFO, in seven
// beats, printable to PDF, with its Excel sheet and a version frozen for
// approval. Every number is the model's, through value sizing; the page
// only lays them out. The same pitch feeds the sheet (R6).

export interface PitchScreenProps {
  featureId: string;
  user: Wire<User>;
  onChanged: () => void;
  navigate: (route: Route) => void;
}

export function PitchScreen(props: PitchScreenProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [round, setRound]: State<number> = useState<number>(0);
  // null: the live draft; a number: that frozen version.
  const [shown, setShown]: State<number | null> = useState<number | null>(null);
  const [error, setError]: State<string> = useState<string>("");
  const loaded: Loaded<Wire<PitchView>> = useLoader((): Promise<Wire<PitchView>> => fetchPitch(props.featureId), `pitch:${props.featureId}:${round}`);

  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const view: Wire<PitchView> = loaded.data;
  const frozen: Wire<PitchView>["frozen"][number] | undefined = shown === null ? undefined : view.frozen.find((item: Wire<PitchView>["frozen"][number]): boolean => item.version === shown);
  const pitch: Wire<PitchContent> = frozen?.content ?? view.live;

  async function freeze(): Promise<void> {
    try {
      const after: Wire<PitchView> = await freezePitch(props.featureId);
      const newest: Wire<PitchView>["frozen"][number] | undefined = after.frozen[after.frozen.length - 1];
      setShown(newest?.version ?? null);
      setError("");
      setRound((previous: number): number => previous + 1);
      props.onChanged();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className="stack pitch">
      <section id={ANCHORS.pitchFreeze} className="panel stack-tight pitch-stamp no-print">
        <div className="row pitch-stamp-row">
          <label className="field">
            <span>{t("pitch.page.version")}</span>
            <select value={shown === null ? "live" : String(shown)} onChange={(event: ChangeEvent<HTMLSelectElement>): void => setShown(event.target.value === "live" ? null : Number(event.target.value))}>
              <option value="live">{t("pitch.page.live")}</option>
              {view.frozen.map(
                (item: Wire<PitchView>["frozen"][number]): JSX.Element => (
                  <option key={item.version} value={String(item.version)}>
                    {t("pitch.page.frozenOption", { version: item.version, date: formatDate(item.frozenOn, language), name: item.frozenBy })}
                  </option>
                ),
              )}
            </select>
          </label>
          <a className="button" href={pitchWorkbookUrl(props.featureId, shown, language)}>
            {t("pitch.page.excel")}
          </a>
          <button type="button" onClick={(): void => window.print()}>
            {t("pitch.page.print")}
          </button>
          {canEdit && shown === null && (
            <button type="button" className="primary" disabled={view.live.results === null} onClick={(): void => void freeze()}>
              {t("pitch.page.freeze")}
            </button>
          )}
        </div>
        <p className="small muted">{shown === null ? t("pitch.page.liveHelp") : t("pitch.page.frozenHelp")}</p>
        {error !== "" && <p className="error small">{error}</p>}
      </section>
      <PitchStory pitch={pitch} stamp={frozen === undefined ? t("pitch.page.stampLive", { date: formatDate(pitch.builtOn, language) }) : t("pitch.page.stampFrozen", { version: frozen.version, date: formatDate(frozen.frozenOn, language), name: frozen.frozenBy })} t={t} />
      <ForecastPanel featureId={props.featureId} canDecide={props.user.role !== "finance"} round={round} navigate={props.navigate} />
    </div>
  );
}

interface PitchStoryProps {
  pitch: Wire<PitchContent>;
  stamp: string;
  t: Translate;
}

// The seven beats (R1).
function PitchStory(props: PitchStoryProps): JSX.Element {
  const { language }: Text = useText();
  const t: Translate = props.t;
  const pitch: Wire<PitchContent> = props.pitch;
  const results: Wire<SizingResults> | null = pitch.results;
  const base: Wire<SizingResults>["scenarios"]["base"] | null = results?.scenarios.base ?? null;
  return (
    <article className="panel stack pitch-story">
      <header className="stack-tight">
        <p className="eyebrow">
          {pitch.productName} · {props.stamp}
        </p>
        <h1>{pitch.featureName}</h1>
        <p className="pitch-question">{pitch.question}</p>
      </header>

      <Beat number={1} title={t("pitch.beat.ask")}>
        <p>{pitch.brief.ask ?? t("pitch.page.notAnswered")}</p>
        <dl className="dl small">
          <dt>{t("brief.q.customer")}</dt>
          <dd>{pitch.brief.customer ?? "—"}</dd>
          <dt>{t("brief.q.need")}</dt>
          <dd>{pitch.brief.need ?? "—"}</dd>
          <dt>{t("brief.q.value")}</dt>
          <dd>{pitch.brief.value ?? "—"}</dd>
        </dl>
        {base !== null && (
          <p className="pitch-headline">
            {base.paybackMonth === null
              ? t("pitch.page.headlineNoPayback", { money: formatMoneyCompact(base.netImpactAtHorizon, language), target: paybackTargetText(pitch.sizing.paybackTarget, t, language) })
              : t("pitch.page.headline", { money: formatMoneyCompact(base.netImpactAtHorizon, language), payback: t("pitch.page.month", { month: base.paybackMonth }), target: paybackTargetText(pitch.sizing.paybackTarget, t, language) })}
          </p>
        )}
      </Beat>

      <Beat number={2} title={t("pitch.beat.doNothing")}>
        <p className="small muted">{t("pitch.page.doNothingLead")}</p>
        <ul className="list-plain">
          {pitch.sizing.drivers.map(
            (driver: Wire<DriverSizingView>): JSX.Element => (
              <li key={driver.lever}>
                <strong>{t(`lever.name.${driver.lever}`)}</strong>: {formatLever(driver.today, driver.lever, language)}{" "}
                <span className="muted small">
                  ({t("pitch.page.band", { low: formatLever(driver.band.low, driver.lever, language), high: formatLever(driver.band.high, driver.lever, language) })})
                </span>
              </li>
            ),
          )}
        </ul>
      </Beat>

      <Beat number={3} title={t("pitch.beat.pays")}>
        {pitch.sizing.rollout !== null && <p className="small">{t("sizing.rollout.summary", { launch: pitch.sizing.rollout.launchMonth, adoption: pitch.sizing.rollout.adoptionMonths })}</p>}
        {pitch.sizing.drivers.map(
          (driver: Wire<DriverSizingView>): JSX.Element => (
            <div key={driver.lever} className="stack-tight">
              <h3>
                {t(`lever.name.${driver.lever}`)} · {t(`levers.direction.${driver.direction}`)}
              </h3>
              <FactorTable factors={driver.factors} t={t} />
            </div>
          ),
        )}
        <h3>{t("pitch.page.costs")}</h3>
        {pitch.sizing.costs.map(
          (cost: Wire<CostView>): JSX.Element => (
            <div key={cost.line.id} className="stack-tight">
              <p className="small">
                <strong>{cost.line.name}</strong> · {t(`sizing.costs.kind.${cost.line.kind}`)}
              </p>
              <FactorTable factors={cost.factors} t={t} />
            </div>
          ),
        )}
        {results !== null && <ScenarioTable results={results} t={t} />}
      </Beat>

      <Beat number={4} title={t("pitch.beat.mustBeTrue")}>
        <ul className="list-plain stack-tight">
          {pitch.sizing.drivers.map(
            (driver: Wire<DriverSizingView>): JSX.Element => (
              <li key={driver.lever}>
                <strong>{t(`lever.name.${driver.lever}`)}</strong>:{" "}
                {driver.breakEven.kind === "found"
                  ? t(driver.direction === "up" ? "sizing.stake.breakEvenUp" : "sizing.stake.breakEvenDown", { change: formatLever(driver.breakEven.change, driver.lever, language), month: pitch.sizing.paybackTarget.month })
                  : t("sizing.stake.outOfReach", { month: pitch.sizing.paybackTarget.month })}
                {driver.goal.target !== null && (
                  <>
                    {" "}
                    {t("pitch.page.target", { today: formatLever(driver.today, driver.lever, language), value: formatLever(driver.goal.target.value, driver.lever, language), month: driver.goal.target.byMonth })}
                  </>
                )}
              </li>
            ),
          )}
        </ul>
      </Beat>

      <Beat number={5} title={t("pitch.beat.howSure")}>
        {pitch.evidence.length === 0 && <p className="small muted">{t("pitch.page.noEvidence")}</p>}
        <ul className="list-plain stack-tight">
          {pitch.evidence.map(
            (item: Wire<PitchEvidence>): JSX.Element => (
              <li key={item.id} className="small">
                <span className="chip">{t(`sizing.evidence.strength.${item.strength}`)}</span> <strong>{item.title}</strong>
                {item.quote !== "" && <span className="muted"> · {t("sizing.evidence.quote", { quote: item.quote })}</span>}
                <span className="muted"> · {item.sources.join("; ")}</span>
              </li>
            ),
          )}
        </ul>
      </Beat>

      <Beat number={6} title={t("pitch.beat.considered")}>
        <InsightList title={t("pitch.page.questions")} items={pitch.considered.questions} />
        <InsightList title={t("pitch.page.risks")} items={pitch.considered.risks} />
        <InsightList title={t("pitch.page.analogues")} items={pitch.considered.analogues} />
        {pitch.considered.briefRisks.length > 0 && (
          <div className="stack-tight">
            <h3>{t("pitch.page.briefRisks")}</h3>
            <ul className="list-plain small">
              {pitch.considered.briefRisks.map(
                (gap: Wire<GapItem>): JSX.Element => (
                  <li key={gap.suggestionId}>
                    <strong>{gap.gap.title}</strong>
                    {gap.closure === null ? <span className="muted"> · {t("pitch.page.open")}</span> : <span className="muted"> · {gap.closure.finding}</span>}
                  </li>
                ),
              )}
            </ul>
          </div>
        )}
        {pitch.considered.dismissed > 0 && <p className="small muted">{t("pitch.page.dismissed", { count: pitch.considered.dismissed })}</p>}
      </Beat>

      <Beat number={7} title={t("pitch.beat.deal")}>
        <p>{pitch.brief.ask ?? t("pitch.page.notAnswered")}</p>
        {base !== null && (
          <p>
            {base.paybackMonth === null
              ? t("pitch.page.dealNoPayback", { money: formatMoneyCompact(base.netImpactAtHorizon, language), target: paybackTargetText(pitch.sizing.paybackTarget, t, language) })
              : t("pitch.page.deal", { money: formatMoneyCompact(base.netImpactAtHorizon, language), payback: t("pitch.page.month", { month: base.paybackMonth }), target: paybackTargetText(pitch.sizing.paybackTarget, t, language) })}
          </p>
        )}
        <PitchGoals goals={pitch.goals ?? null} />
      </Beat>
    </article>
  );
}

interface BeatProps {
  number: number;
  title: string;
  children: ReactNode;
}

function Beat(props: BeatProps): JSX.Element {
  return (
    <section className="pitch-beat stack-tight">
      <h2>
        <span className="pitch-beat-number">{props.number}</span> {props.title}
      </h2>
      {props.children}
    </section>
  );
}

interface FactorTableProps {
  factors: Wire<FactorView>[];
  t: Translate;
}

function FactorTable(props: FactorTableProps): JSX.Element {
  const { language }: Text = useText();
  const t: Translate = props.t;
  return (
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
          <th scope="col">{t("pitch.page.why")}</th>
        </tr>
      </thead>
      <tbody>
        {props.factors.map(
          (view: Wire<FactorView>): JSX.Element => (
            <tr key={view.factor.id}>
              <th scope="row">{factorName(view.factor, t)}</th>
              {SCENARIO_NAMES.map(
                (name: ScenarioName): JSX.Element => (
                  <td key={name} className="num">
                    {view.current === null ? "—" : formatFactor(view.current.values[name], view.factor.unit, language)}
                  </td>
                ),
              )}
              <td className="muted">{view.current === null ? "" : justificationOf(view.current.reason)}</td>
            </tr>
          ),
        )}
      </tbody>
    </table>
  );
}

interface ScenarioTableProps {
  results: Wire<SizingResults>;
  t: Translate;
}

function ScenarioTable(props: ScenarioTableProps): JSX.Element {
  const { language }: Text = useText();
  const t: Translate = props.t;
  const results: Wire<SizingResults> = props.results;
  return (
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
                {results.scenarios[name].paybackMonth === null ? t("pitch.page.noPayback") : t("pitch.page.month", { month: results.scenarios[name].paybackMonth })}
              </td>
            ),
          )}
        </tr>
        <tr>
          <th scope="row">{t("sizing.strip.netProfit", { months: 36 })}</th>
          {SCENARIO_NAMES.map(
            (name: ScenarioName): JSX.Element => (
              <td key={name} className="num">
                {formatMoneyCompact(results.scenarios[name].netImpactAtHorizon, language)}
              </td>
            ),
          )}
        </tr>
        {results.valuation !== null && (
          <tr>
            <th scope="row">{t("ideation.scenarios.dcf")}</th>
            {SCENARIO_NAMES.map(
              (name: ScenarioName): JSX.Element => (
                <td key={name} className="num">
                  {formatMoneyCompact(results.scenarios[name].value?.presentValue ?? "0", language)}
                </td>
              ),
            )}
          </tr>
        )}
      </tbody>
    </table>
  );
}

interface InsightListProps {
  title: string;
  items: Wire<Insight>[];
}

function InsightList(props: InsightListProps): JSX.Element | null {
  if (props.items.length === 0) {
    return null;
  }
  return (
    <div className="stack-tight">
      <h3>{props.title}</h3>
      <ul className="list-plain small stack-tight">
        {props.items.map(
          (item: Wire<Insight>): JSX.Element => (
            <li key={item.id}>
              <strong>{item.title}</strong> <span className="muted">{item.detail}</span>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

// The company's goals: what the feature's base case does to each, and the
// PM's review where it works against one (founder, 2026-12-04). Versions
// frozen before then have none.
function PitchGoals(props: { goals: Wire<FeatureGoals> | null }): JSX.Element | null {
  const { t }: Text = useText();
  if (props.goals === null || props.goals.state !== "checked" || props.goals.cells.length === 0) {
    return null;
  }
  const goals: Wire<FeatureGoals> = props.goals;
  return (
    <div className="stack-tight">
      <h3>{t("pitch.page.goals")}</h3>
      <ul className="list-plain stack-tight">
        {goals.cells.map((cell: Wire<GoalEffectCell>): JSX.Element | null => {
          const goal: Wire<CompanyGoal> | undefined = goals.goals.find((item: Wire<CompanyGoal>): boolean => item.id === cell.goalId);
          if (goal === undefined) {
            return null;
          }
          return (
            <li key={cell.goalId} className="stack-tight">
              <div className="goal-line-head">
                <GoalTitle goal={goal} />
                <AlignmentChip alignment={cell.effect.alignment} />
              </div>
              {cell.review !== null && <blockquote className="decision-quote">{cell.review.text}</blockquote>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
