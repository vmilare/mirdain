import type { JSX, MouseEvent } from "react";
import { MAX_TARGET_METRICS } from "../../../src/domain/brief.ts";
import type { MetricCard, MetricCardName, MetricDetail, MetricDetailName, ProductMetrics } from "../../../src/service/metrics-service.ts";
import { fetchProductMetrics } from "../api.ts";
import { formatCount, formatMoney, formatMonth, formatPercent } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text, Translate } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// On a feature's brief, the PM picks on these cards the metrics the feature
// aims to improve, most important first (decision log, 2026-11-30).
export interface TargetPicking {
  chosen: MetricCardName[];
  onChange: (metrics: MetricCardName[]) => void;
}

export interface MetricsSectionProps {
  productId: string;
  // null on the product's page, where the cards only show the numbers.
  picking: TargetPicking | null;
}

// The product's numbers today (PRD 01, R5 as revised): the baseline a
// feature has to beat. Entered figures show their source; computed ones
// open to show their formula and inputs; a missing input is a visible gap.
export function MetricsSection(props: MetricsSectionProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const loaded: Loaded<Wire<ProductMetrics>> = useLoader(
    (): Promise<Wire<ProductMetrics>> => fetchProductMetrics(props.productId),
    `metrics:${props.productId}`,
  );

  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return null;
  }
  const metrics: Wire<ProductMetrics> = loaded.data;
  const picking: TargetPicking | null = props.picking;
  const chosen: MetricCardName[] = picking === null ? [] : picking.chosen;
  // Finance, and a finished brief, see the choice but can't change it.
  const canPick: boolean = picking !== null && canEdit;
  const full: boolean = chosen.length >= MAX_TARGET_METRICS;

  // A chosen metric is removed, and the ones after it move up; any other is
  // added at the end, unless three are chosen already.
  function toggle(name: MetricCardName): void {
    if (picking === null) {
      return;
    }
    const next: MetricCardName[] = [];
    let removed: boolean = false;
    for (const metric of chosen) {
      if (metric === name) {
        removed = true;
      } else {
        next.push(metric);
      }
    }
    if (!removed) {
      if (full) {
        return;
      }
      next.push(name);
    }
    picking.onChange(next);
  }

  const asOf: string = metrics.month === null ? t("metrics.none") : t("metrics.subtitle", { month: formatMonth(metrics.month, language) });

  return (
    <section className="stack-tight">
      {/* On the product's page the cards are the section; on the brief the
          panel around them asks the question, so here they only need the
          picks in order and the month of the figures. */}
      {picking === null ? (
        <div className="section-head">
          <div>
            <h2>{t("metrics.title")}</h2>
            <p className="small muted">{asOf}</p>
          </div>
        </div>
      ) : (
        <TargetSlots chosen={chosen} onRemove={canPick ? toggle : null} />
      )}
      {metrics.cards.length > 0 && (
        <div className={picking === null ? "kpis" : "kpis is-picking"}>
          {metrics.cards.map((card: Wire<MetricCard>): JSX.Element => {
            const rank: number = chosen.indexOf(card.name) + 1;
            const pickable: boolean = canPick && (rank > 0 || !full);
            return (
              <MetricTile
                key={card.name}
                card={card}
                rank={rank > 0 ? rank : null}
                onPick={pickable ? (): void => toggle(card.name) : null}
                showPicker={canPick}
                nextRank={chosen.length + 1}
              />
            );
          })}
        </div>
      )}
      {picking !== null && <p className="small muted">{canPick && full ? `${t("metrics.pick.full")} ${asOf}` : asOf}</p>}
    </section>
  );
}

interface TargetSlotsProps {
  chosen: MetricCardName[];
  // Removes a pick; null when the picks can't be changed.
  onRemove: ((name: MetricCardName) => void) | null;
}

// The three places a pick can take, in order: the most important first,
// the other two optional. A filled one names its metric and, when the PM
// can edit, removes it on a click.
function TargetSlots(props: TargetSlotsProps): JSX.Element {
  const { t }: Text = useText();
  const slots: JSX.Element[] = [];
  for (let rank: number = 1; rank <= MAX_TARGET_METRICS; rank += 1) {
    const metric: MetricCardName | undefined = props.chosen[rank - 1];
    slots.push(<TargetSlot key={rank} rank={rank} metric={metric ?? null} onRemove={props.onRemove} />);
  }
  return (
    <div className="target-slots" aria-label={t("metrics.pick.slots")}>
      {slots}
    </div>
  );
}

interface TargetSlotProps {
  rank: number;
  metric: MetricCardName | null;
  onRemove: ((name: MetricCardName) => void) | null;
}

function TargetSlot(props: TargetSlotProps): JSX.Element {
  const { t }: Text = useText();
  const rank: JSX.Element = <span className="slot-rank">{props.rank}</span>;
  if (props.metric === null) {
    return (
      <span className="target-slot">
        {rank}
        {props.rank === 1 ? t("metrics.pick.slotFirst") : t("metrics.pick.slotMore")}
      </span>
    );
  }
  const metric: MetricCardName = props.metric;
  const name: string = t(`metrics.card.${metric}`);
  const onRemove: ((name: MetricCardName) => void) | null = props.onRemove;
  if (onRemove === null) {
    return (
      <span className="target-slot is-filled">
        {rank}
        {name}
      </span>
    );
  }
  return (
    <button type="button" className="target-slot is-filled" aria-label={t("metrics.pick.removeSlot", { metric: name })} onClick={(): void => onRemove(metric)}>
      {rank}
      {name}
      <span className="slot-x" aria-hidden="true">
        ×
      </span>
    </button>
  );
}

interface MetricTileProps {
  card: Wire<MetricCard>;
  // Its place among the metrics to improve (1 = most important), or null.
  rank: number | null;
  // null when it can't be clicked: no picking here, or three already chosen.
  onPick: (() => void) | null;
  // Whether the corner button shows at all (picking, and allowed to edit).
  showPicker: boolean;
  // The rank it would get if chosen now, for the button's label.
  nextRank: number;
}

function MetricTile(props: MetricTileProps): JSX.Element {
  const { t }: Text = useText();
  const card: Wire<MetricCard> = props.card;
  const name: string = t(`metrics.card.${card.name}`);
  const classes: string[] = ["kpi"];
  if (card.value === null) {
    classes.push("missing");
  }
  if (props.onPick !== null) {
    classes.push("is-pickable");
  }
  if (props.rank !== null) {
    classes.push("is-target");
  }

  // The whole card takes the click, so picking is quick with a mouse; the
  // corner button does the same for the keyboard and screen readers. Both
  // call onPick once: the button stops its click from reaching the card.
  function pickFromButton(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation();
    props.onPick?.();
  }

  return (
    <div className={classes.join(" ")} onClick={props.onPick ?? undefined}>
      <div className="kpi-head">
        <span className="name">{name}</span>
        {props.showPicker && (
          <button
            type="button"
            className="kpi-pick"
            aria-pressed={props.rank !== null}
            disabled={props.onPick === null}
            aria-label={
              props.rank === null ? t("metrics.pick.choose", { metric: name, rank: props.nextRank }) : t("metrics.pick.remove", { metric: name, rank: props.rank })
            }
            onClick={pickFromButton}
          >
            {props.rank ?? "+"}
          </button>
        )}
        {!props.showPicker && props.rank !== null && (
          <span className="kpi-pick" aria-label={t("metrics.pick.rank", { rank: props.rank })}>
            {props.rank}
          </span>
        )}
      </div>
      <TileBody card={card} />
    </div>
  );
}

interface TileBodyProps {
  card: Wire<MetricCard>;
}

// The number and where it comes from: its source, its formula, or what's
// missing to compute it.
function TileBody(props: TileBodyProps): JSX.Element {
  const { t, language }: Text = useText();
  const card: Wire<MetricCard> = props.card;

  if (card.value === null) {
    return (
      <>
        <span className="v">{t("metrics.missingValue")}</span>
        <span className="small muted">
          {card.problem ?? t("metrics.missing", { inputs: detailNames(card.missing, t) })}
        </span>
      </>
    );
  }

  return (
    <>
      <span className="v">{formatCardValue(card.name, card.value, language)}</span>
      {card.kind === "entered" ? (
        <span className="chip source-chip">{card.source}</span>
      ) : (
        // Opening the formula isn't picking the card.
        <details className="how" onClick={(event: MouseEvent<HTMLDetailsElement>): void => event.stopPropagation()}>
          <summary className="chip computed-chip">{t("metrics.computed")}</summary>
          <p className="small">{t(`metrics.formula.${card.name}`)}</p>
          <dl className="dl small">
            {card.details.map(
              (detail: Wire<MetricDetail>): JSX.Element => (
                <DetailRow key={detail.name} detail={detail} />
              ),
            )}
          </dl>
        </details>
      )}
    </>
  );
}

interface DetailRowProps {
  detail: Wire<MetricDetail>;
}

function DetailRow(props: DetailRowProps): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <>
      <dt>{t(`metrics.detail.${props.detail.name}`)}</dt>
      <dd className="num">{formatDetail(props.detail.name, props.detail.value, language, t)}</dd>
    </>
  );
}

function detailNames(names: MetricDetailName[], t: Translate): string {
  const labels: string[] = [];
  for (const name of names) {
    labels.push(t(`metrics.detail.${name}`));
  }
  return labels.join(", ");
}

function formatCardValue(name: MetricCardName, value: string, language: Language): string {
  if (name === "revenuePerUser") {
    return formatMoney(value, language, 2);
  }
  if (name === "ltv" || name === "cac") {
    return formatMoney(value, language, 0);
  }
  return formatCount(value, language, 0);
}

function formatDetail(name: MetricDetailName, value: string, language: Language, t: Translate): string {
  if (name === "revenue" || name === "costToServe" || name === "acquisitionSpend" || name === "margin") {
    return formatMoney(value, language, 2);
  }
  if (name === "retention" || name === "discountRate") {
    return formatPercent(value, language);
  }
  if (name === "horizonMonths") {
    return t("metrics.months", { count: Number(value) });
  }
  return formatCount(value, language, 0);
}
