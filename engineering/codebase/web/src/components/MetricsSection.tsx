import type { JSX } from "react";
import type { MetricCard, MetricCardName, MetricDetail, MetricDetailName, ProductMetrics } from "../../../src/service/metrics-service.ts";
import { fetchProductMetrics } from "../api.ts";
import { formatCount, formatMoney, formatMonth, formatPercent } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text, Translate } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

export interface MetricsSectionProps {
  productId: string;
}

// The product's numbers today (PRD 01, R5 as revised): the baseline a
// feature has to beat. Entered figures show their source; computed ones
// open to show their formula and inputs; a missing input is a visible gap.
export function MetricsSection(props: MetricsSectionProps): JSX.Element | null {
  const { t, language }: Text = useText();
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

  return (
    <section className="stack-tight">
      <div className="section-head">
        <div>
          <h2>{t("metrics.title")}</h2>
          <p className="small muted">
            {metrics.month === null ? t("metrics.none") : t("metrics.subtitle", { month: formatMonth(metrics.month, language) })}
          </p>
        </div>
      </div>
      {metrics.cards.length > 0 && (
        <div className="kpis">
          {metrics.cards.map(
            (card: Wire<MetricCard>): JSX.Element => (
              <MetricTile key={card.name} card={card} />
            ),
          )}
        </div>
      )}
    </section>
  );
}

interface MetricTileProps {
  card: Wire<MetricCard>;
}

function MetricTile(props: MetricTileProps): JSX.Element {
  const { t, language }: Text = useText();
  const card: Wire<MetricCard> = props.card;

  if (card.value === null) {
    return (
      <div className="kpi missing">
        <span className="name">{t(`metrics.card.${card.name}`)}</span>
        <span className="v">{t("metrics.missingValue")}</span>
        <span className="small muted">
          {card.problem ?? t("metrics.missing", { inputs: detailNames(card.missing, t) })}
        </span>
      </div>
    );
  }

  return (
    <div className="kpi">
      <span className="name">{t(`metrics.card.${card.name}`)}</span>
      <span className="v">{formatCardValue(card.name, card.value, language)}</span>
      {card.kind === "entered" ? (
        <span className="chip source-chip">{card.source}</span>
      ) : (
        <details className="how">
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
    </div>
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
