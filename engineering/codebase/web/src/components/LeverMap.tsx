import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Lever, LeverDirection, LeverEffect, LeverId } from "../../../src/domain/levers.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { LeverLinkProposal, LeverRangeProposal, Suggestion } from "../../../src/domain/suggestion.ts";
import type { LeverMap as LeverMapData, RankedLever } from "../../../src/service/lever-map-service.ts";
import { acceptSuggestion, addDriver, fetchLeverMap, fetchSuggestions, rejectSuggestion } from "../api.ts";
import { formatDate, formatMoneyCompact } from "../format.ts";
import { formatLever } from "../lever-format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { ANCHORS } from "../jump.ts";
import { describeError } from "./form-helpers.tsx";
import { PRODUCT_HORIZON_MONTHS, PRODUCT_HORIZONS } from "../../../src/model/engine/standard-product-tree.ts";
import { PanelHead } from "./PanelHead.tsx";
import { LaunchPlanPanel } from "./LaunchPlanPanel.tsx";
import { RangeEditor } from "./RangeEditor.tsx";
import { Tornado } from "./Tornado.tsx";
import type { TornadoBar } from "./Tornado.tsx";

// Value drivers (PRD 04, as revised on 2026-11-30; once "the lever map"),
// the second step of a feature's journey. First, what makes the product
// succeed: its key metrics, ranked by how much each moves its 36-month
// contribution. Then the feature's impact: which of those it moves, and
// which way, as hypotheses from the brief's goal, the analyst or the PM,
// each confirmed or rejected by the PM. The model says whether each one
// helps or hurts the result; every number comes from the model.

export interface LeverMapProps {
  featureId: string;
  initiativeId: string;
  user: Wire<User>;
  // Something changed: the journey checks again whether the step is done.
  onChanged: () => void;
}

export function LeverMapScreen(props: LeverMapProps): JSX.Element {
  const { t, language }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const [months, setMonths]: State<number> = useState<number>(PRODUCT_HORIZON_MONTHS);
  const key: string = `${props.featureId}:${round}`;
  const map: Loaded<Wire<LeverMapData>> = useLoader(
    (): Promise<Wire<LeverMapData>> => fetchLeverMap(props.featureId, months),
    `levers:${key}:${months}`,
  );
  const pending: Loaded<Wire<Suggestion[]>> = useLoader(
    (): Promise<Wire<Suggestion[]>> => fetchSuggestions(props.initiativeId, "pending"),
    `lever-proposals:${key}`,
  );

  function changed(): void {
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  if (map.error !== null) {
    return <p className="error">{t("app.error", { message: map.error })}</p>;
  }
  if (map.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const data: Wire<LeverMapData> = map.data;
  const drivers: Wire<Suggestion>[] = [];
  const ranges: Wire<Suggestion>[] = [];
  for (const item of pending.data ?? []) {
    if (item.payload.kind === "lever-link") {
      drivers.push(item);
    } else if (item.payload.kind === "lever-range") {
      ranges.push(item);
    }
  }
  const lead: string = data.result === null ? t("levers.cantRun") : t("levers.panel.metrics.lead", { months: data.horizonMonths });

  return (
    <div className="stack">
      {data.fromZero && <LaunchPlanPanel productId={data.productId} onChanged={changed} />}
      <section className="panel stack-tight">
        <PanelHead eyebrow={t("levers.panel.metrics.eyebrow")} title={t("levers.panel.metrics.title", { product: data.productName })} lead={lead} />
        <HorizonPicker months={months} onPick={setMonths} />
        {!data.profileSigned && <p className="notice small">{t(data.fromZero ? "levers.noProfileLaunch" : "levers.noProfile")}</p>}
        {data.missing.length > 0 && (
          <p className="warning small">
            {t("levers.missing", { levers: data.missing.map((id: Wire<LeverMapData>["missing"][number]): string => t(`lever.name.${id}`)).join(", ") })}
          </p>
        )}
        {data.ranked.length > 0 && <Tornadoes map={data} />}
      </section>
      <ImpactPanel featureId={props.featureId} map={data} proposals={drivers} user={props.user} onChanged={changed} />
      {ranges.length > 0 && (
        <section className="panel stack-tight">
          <PanelHead eyebrow={t("levers.panel.ranges.eyebrow")} title={t("levers.panel.ranges.title")} lead={t("levers.panel.ranges.lead")} />
          {ranges.map(
            (proposal: Wire<Suggestion>): JSX.Element => (
              <ProposalCard key={proposal.id} proposal={proposal} map={data} user={props.user} onDecided={changed} />
            ),
          )}
        </section>
      )}
      {data.ranked.length > 0 && (
        <section className="panel stack-tight" id={ANCHORS.leverList}>
          <PanelHead eyebrow={t("levers.panel.list.eyebrow")} title={t("levers.panel.list.title")} lead={t("levers.panel.list.lead")} />
          <div className="lever-head small" aria-hidden="true">
            <span />
            <span>{t("levers.column.metric")}</span>
            <span>{t("levers.column.label")}</span>
            <span>{t("levers.column.today")}</span>
            <span>{t("levers.column.low")}</span>
            <span>{t("levers.column.high")}</span>
            <span>{t("levers.column.rangeFrom")}</span>
            <span className="lever-change">{t("levers.column.contribution", { months: data.horizonMonths })}</span>
            <span className="lever-change">{t("levers.column.netProfit", { months: data.horizonMonths })}</span>
          </div>
          <ol className="lever-list">
            {data.ranked.map(
              (item: Wire<RankedLever>, index: number): JSX.Element => (
                <LeverRow key={item.lever.id} featureId={props.featureId} item={item} rank={index + 1} onChanged={changed} />
              ),
            )}
          </ol>
        </section>
      )}
    </div>
  );
}

interface HorizonPickerProps {
  months: number;
  onPick: (months: number) => void;
}

// The time frame every number on this screen adds up over.
function HorizonPicker(props: HorizonPickerProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="horizon-picker small">
      <span id="horizon-label">{t("levers.horizon.label")}</span>
      <div className="seg" role="group" aria-labelledby="horizon-label">
        {PRODUCT_HORIZONS.map(
          (months: number): JSX.Element => (
            <button key={months} type="button" aria-pressed={props.months === months} onClick={(): void => props.onPick(months)}>
              {t("levers.horizon.option", { months: months })}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

interface TornadoesProps {
  map: Wire<LeverMapData>;
}

// The contribution margin on the left, net profit on the right (founder,
// 2026-12-02), so each metric's pattern can be compared across the two:
// side by side on a wide screen, one under the other on a narrow one. Each
// chart shows only the metrics that can move it, as the model's tree says
// (inContribution, inNetProfit), and names the ones it leaves out.
function Tornadoes(props: TornadoesProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const map: Wire<LeverMapData> = props.map;
  if (map.netProfit === null || map.result === null) {
    return null;
  }
  const contributionBars: TornadoBar[] = [];
  const contributionLeftOut: string[] = [];
  const profitBars: TornadoBar[] = [];
  const profitLeftOut: string[] = [];
  for (const item of map.ranked) {
    const name: string = t(`lever.name.${item.lever.id}`);
    if (item.inContribution) {
      contributionBars.push({ lever: item.lever, atLow: item.resultAtLow, atHigh: item.resultAtHigh, swing: item.swing });
    } else {
      contributionLeftOut.push(name);
    }
    if (item.inNetProfit) {
      profitBars.push({ lever: item.lever, atLow: item.netProfitAtLow, atHigh: item.netProfitAtHigh, swing: item.netProfitSwing });
    } else {
      profitLeftOut.push(name);
    }
  }
  return (
    <div className="tornadoes">
      <Tornado
        title={t("levers.chart.contribution.title")}
        lead={t("levers.chart.contribution.lead", { months: map.horizonMonths, today: formatMoneyCompact(map.result, language) })}
        today={map.result}
        bars={contributionBars}
        leftOut={contributionLeftOut}
      />
      <Tornado
        title={t("levers.chart.netProfit.title")}
        lead={t("levers.chart.netProfit.lead", { months: map.horizonMonths, today: formatMoneyCompact(map.netProfit, language) })}
        today={map.netProfit}
        bars={profitBars}
        leftOut={profitLeftOut}
      />
    </div>
  );
}

interface LeverRowProps {
  featureId: string;
  item: Wire<RankedLever>;
  rank: number;
  // A range was saved: the screen reloads.
  onChanged: () => void;
}

// A lever: name, label, today's value, its range and where it comes from,
// the change in the result; the feature's reason when it moves it. Opens to
// show source, owner, confidence and date. Under the name, the product
// figures it's computed from, or "Suggested" when no figure gives it
// (founder, 2026-12-02); below the row, a way to set its range.
function LeverRow(props: LeverRowProps): JSX.Element {
  const { t, language }: Text = useText();
  const lever: Wire<Lever> = props.item.lever;
  const range: Wire<Lever>["range"] = lever.range;
  return (
    <li className={props.item.link === null ? "lever" : "lever linked"}>
      <details>
        <summary>
          <span className="lever-rank">{props.rank}</span>
          <span className="lever-name">
            {t(`lever.name.${lever.id}`)}
            {lever.suggested && <span className="chip suggested-chip">{t("levers.suggested.tag")}</span>}
            <span className="lever-figures small muted">{originOf(lever, t)}</span>
          </span>
          <span className={`chip label-${lever.label}`}>{t(`levers.label.${lever.label}`)}</span>
          <span className="lever-today">{formatLever(lever.value, lever.id, language)}</span>
          <span className="lever-low" data-label={t("levers.column.low")}>
            {formatLever(range.low, lever.id, language)}
          </span>
          <span className="lever-high" data-label={t("levers.column.high")}>
            {formatLever(range.high, lever.id, language)}
          </span>
          <span className="lever-origin">
            <span className={range.origin === "default" ? "chip warn-chip" : "chip"}>{t(`levers.origin.${range.origin}`)}</span>
          </span>
          <span className="lever-change num" data-label={t("levers.chart.contribution.title")}>
            {props.item.inContribution ? formatMoneyCompact(props.item.swing, language) : <span className="muted">{t("levers.column.notPart")}</span>}
          </span>
          <span className="lever-change lever-profit num" data-label={t("levers.chart.netProfit.title")}>
            {formatMoneyCompact(props.item.netProfitSwing, language)}
          </span>
        </summary>
        <dl className="dl small">
          <dt>{t("levers.detail.source")}</dt>
          <dd>{lever.source}</dd>
          <dt>{t("levers.detail.owner")}</dt>
          <dd>{lever.owner}</dd>
          <dt>{t("levers.detail.confidence")}</dt>
          <dd>{t(`confidence.${lever.confidence}`)}</dd>
          <dt>{t("levers.detail.asOf")}</dt>
          <dd>{lever.asOf ?? t("levers.detail.standard")}</dd>
          <dt>{t("levers.detail.range")}</dt>
          <dd>
            {range.source === "" ? t("levers.detail.noSource") : range.source}
            {range.acceptedBy !== null && range.acceptedOn !== null && (
              <span className="muted"> · {t("levers.detail.acceptedBy", { name: range.acceptedBy, date: formatDate(range.acceptedOn, language) })}</span>
            )}
          </dd>
          <dt>{t("levers.detail.ends")}</dt>
          <dd>
            {formatMoneyCompact(props.item.resultAtLow, language)} → {formatMoneyCompact(props.item.resultAtHigh, language)}
          </dd>
        </dl>
      </details>
      <RangeEditor featureId={props.featureId} lever={lever} onSaved={props.onChanged} />
      {props.item.link !== null && (
        <div className="lever-link small">
          <DriverLine lever={lever.id} direction={props.item.link.direction} effect={props.item.effect} />
          <p>{t("levers.moves", { why: props.item.link.why })}</p>
        </div>
      )}
    </li>
  );
}

// ---- The feature's impact: its value drivers ----

interface ImpactPanelProps {
  featureId: string;
  map: Wire<LeverMapData>;
  // The driver hypotheses waiting for the PM.
  proposals: Wire<Suggestion>[];
  user: Wire<User>;
  onChanged: () => void;
}

// Hypotheses waiting first, then the drivers the PM confirmed, then a way
// to add one. Suggested content looks different (dashed) until confirmed.
function ImpactPanel(props: ImpactPanelProps): JSX.Element {
  const { t, language }: Text = useText();
  const confirmed: Wire<RankedLever>[] = props.map.ranked.filter((item: Wire<RankedLever>): boolean => item.link !== null);
  return (
    <section className="panel stack-tight" id={ANCHORS.leverProposals}>
      <PanelHead eyebrow={t("levers.panel.impact.eyebrow")} title={t("levers.panel.impact.title")} lead={t(props.map.fromZero ? "levers.panel.impact.leadLaunch" : "levers.panel.impact.lead")} />
      {props.proposals.map(
        (proposal: Wire<Suggestion>): JSX.Element => (
          <ProposalCard key={proposal.id} proposal={proposal} map={props.map} user={props.user} onDecided={props.onChanged} />
        ),
      )}
      {props.proposals.length === 0 && confirmed.length === 0 && <p className="small muted">{t("levers.noHypotheses")}</p>}
      {confirmed.length > 0 && (
        <ul className="list-plain driver-list">
          {confirmed.map((item: Wire<RankedLever>): JSX.Element | null => {
            if (item.link === null) {
              return null;
            }
            return (
              <li key={item.lever.id} className="driver-confirmed">
                <DriverLine lever={item.lever.id} direction={item.link.direction} effect={item.effect} />
                <span className="small">{item.link.why}</span>
                <span className="small muted">{t("levers.confirmedBy", { name: item.link.acceptedBy, date: formatDate(item.link.acceptedOn, language) })}</span>
              </li>
            );
          })}
        </ul>
      )}
      <AddDriver featureId={props.featureId} map={props.map} onAdded={props.onChanged} />
    </section>
  );
}

interface DriverLineProps {
  lever: LeverId;
  direction: LeverDirection;
  // null when the map can't say (it can't run yet).
  effect: LeverEffect | null;
}

// "Monthly retention ↑ goes up · helps the result". The arrow repeats the
// words, and the effect is written, so colour is never the only signal.
function DriverLine(props: DriverLineProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <p className="driver-line">
      <strong>{t(`lever.name.${props.lever}`)}</strong>{" "}
      <span className="driver-direction">
        <span aria-hidden="true">{props.direction === "up" ? "↑" : "↓"}</span> {t(`levers.direction.${props.direction}`)}
      </span>
      {props.effect !== null && <span className={`chip effect-${props.effect}`}>{t(`levers.effect.${props.effect}`)}</span>}
    </p>
  );
}

// What a direction would do to the result, from the model's numbers on the
// map; null when the metric isn't on it.
function effectFor(map: Wire<LeverMapData>, lever: LeverId, direction: LeverDirection): LeverEffect | null {
  const item: Wire<RankedLever> | undefined = map.ranked.find((ranked: Wire<RankedLever>): boolean => ranked.lever.id === lever);
  if (item === undefined) {
    return null;
  }
  return direction === "up" ? item.whenUp : item.whenDown;
}

interface ProposalCardProps {
  proposal: Wire<Suggestion>;
  map: Wire<LeverMapData>;
  user: Wire<User>;
  onDecided: () => void;
}

// A hypothesis or a range waiting for the PM (core principle 3): nothing
// counts until it's confirmed.
function ProposalCard(props: ProposalCardProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");
  const payload: Wire<Suggestion>["payload"] = props.proposal.payload;

  async function decide(accept: boolean): Promise<void> {
    try {
      if (accept) {
        await acceptSuggestion(props.proposal.id, props.user.name);
      } else {
        await rejectSuggestion(props.proposal.id);
      }
      props.onDecided();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  let body: JSX.Element;
  if (payload.kind === "lever-range") {
    body = <RangeBody range={payload} />;
  } else if (payload.kind === "lever-link") {
    body = <DriverBody driver={payload} effect={effectFor(props.map, payload.lever, payload.direction)} />;
  } else {
    return null;
  }

  return (
    <article className="card suggestion stack-tight">
      <p className="eyebrow">{t("levers.proposedBy", { who: props.proposal.proposedBy })}</p>
      {body}
      <div className="actions" hidden={!canEdit}>
        <button className="primary" type="button" onClick={(): void => void decide(true)}>
          {payload.kind === "lever-link" ? t("levers.confirm") : t("levers.accept")}
        </button>
        <button type="button" onClick={(): void => void decide(false)}>
          {t("levers.reject")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </article>
  );
}

interface RangeBodyProps {
  range: Wire<LeverRangeProposal>;
}

function RangeBody(props: RangeBodyProps): JSX.Element {
  const { t, language }: Text = useText();
  const range: Wire<LeverRangeProposal> = props.range;
  return (
    <>
      <p>
        <strong>{t(`lever.name.${range.lever}`)}</strong>: {formatLever(range.low, range.lever, language)} – {formatLever(range.high, range.lever, language)}
      </p>
      <p className="small">{range.why}</p>
      <p className="small muted">
        {t("inbox.sources")}: {range.source} ({range.date})
      </p>
    </>
  );
}

interface DriverBodyProps {
  driver: Wire<LeverLinkProposal>;
  effect: LeverEffect | null;
}

function DriverBody(props: DriverBodyProps): JSX.Element {
  return (
    <>
      <DriverLine lever={props.driver.lever} direction={props.driver.direction} effect={props.effect} />
      <p className="small">{props.driver.why}</p>
    </>
  );
}

// ---- A driver the PM adds ----

interface AddDriverProps {
  featureId: string;
  map: Wire<LeverMapData>;
  onAdded: () => void;
}

// A button that opens three fields: the key metric, which way, and why.
// While choosing, the model's answer shows: does that help or hurt?
function AddDriver(props: AddDriverProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const first: LeverId | undefined = props.map.ranked[0]?.lever.id;
  const [open, setOpen]: State<boolean> = useState<boolean>(false);
  const [lever, setLever]: State<LeverId | null> = useState<LeverId | null>(first ?? null);
  const [direction, setDirection]: State<LeverDirection> = useState<LeverDirection>("up");
  const [why, setWhy]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  if (!canEdit || lever === null) {
    return null;
  }
  if (!open) {
    return (
      <div>
        <button type="button" onClick={(): void => setOpen(true)}>
          {t("levers.add.button")}
        </button>
      </div>
    );
  }
  const chosen: LeverId = lever;
  const effect: LeverEffect | null = effectFor(props.map, chosen, direction);

  // The select's value is one of the map's own levers.
  function pickLever(event: ChangeEvent<HTMLSelectElement>): void {
    const picked: Wire<RankedLever> | undefined = props.map.ranked.find((item: Wire<RankedLever>): boolean => item.lever.id === event.target.value);
    if (picked !== undefined) {
      setLever(picked.lever.id);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await addDriver(props.featureId, chosen, direction, why);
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
        {t("levers.add.metric")}
        <select value={chosen} onChange={pickLever}>
          {props.map.ranked.map(
            (item: Wire<RankedLever>): JSX.Element => (
              <option key={item.lever.id} value={item.lever.id}>
                {t(`lever.name.${item.lever.id}`)}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="field">
        <span>{t("levers.add.direction")}</span>
        <div className="seg">
          <button type="button" aria-pressed={direction === "up"} onClick={(): void => setDirection("up")}>
            ↑ {t("levers.direction.up")}
          </button>
          <button type="button" aria-pressed={direction === "down"} onClick={(): void => setDirection("down")}>
            ↓ {t("levers.direction.down")}
          </button>
        </div>
      </div>
      {effect !== null && (
        <p className="small">
          <span className={`chip effect-${effect}`}>{t("levers.add.preview", { effect: t(`levers.effect.${effect}`) })}</span>
        </p>
      )}
      <label>
        {t("levers.add.why")}
        <textarea rows={2} value={why} placeholder={t("levers.add.whyPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setWhy(event.target.value)} />
      </label>
      {error !== "" && <p className="error small">{error}</p>}
      <div className="actions">
        <button className="primary" type="submit" disabled={why.trim() === ""}>
          {t("levers.add.save")}
        </button>
        <button type="button" onClick={(): void => setOpen(false)}>
          {t("brief.cancel")}
        </button>
      </div>
    </form>
  );
}

// Where a lever's value comes from, in one line: a standard value, the
// figures it's computed from, or, with no figures (a launch plan, a
// signed profile), its own source.
function originOf(lever: Wire<Lever>, t: Text["t"]): string {
  if (lever.suggested) {
    return t("levers.suggested.notInFigures");
  }
  if (lever.figures.length === 0) {
    return lever.source;
  }
  return t("levers.figures.from", { figures: lever.figures.map((key: Wire<Lever>["figures"][number]): string => t(`metrics.detail.${key}`)).join(", ") });
}
