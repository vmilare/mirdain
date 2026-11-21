import { useState } from "react";
import type { JSX } from "react";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { Lever } from "../../../src/domain/levers.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { Suggestion } from "../../../src/domain/suggestion.ts";
import type { LeverMap as LeverMapData, RankedLever } from "../../../src/service/lever-map-service.ts";
import { acceptSuggestion, fetchLeverMap, fetchSuggestions, rejectSuggestion } from "../api.ts";
import { formatDate, formatMoneyCompact } from "../format.ts";
import { formatLever } from "../lever-format.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { ANCHORS } from "../jump.ts";
import { describeError } from "./form-helpers.tsx";

// The lever map (PRD 04), the second step of a feature's journey: the
// product's value levers ranked by how much each moves its 36-month
// contribution, the levers this feature moves highlighted, and what the
// analyst proposes (benchmark ranges, links) waiting for the PM. Every
// number comes from the model; the chart only draws them.

export interface LeverMapProps {
  featureId: string;
  initiativeId: string;
  user: Wire<User>;
  // Something changed: the journey checks again whether the map is done.
  onChanged: () => void;
}

export function LeverMapScreen(props: LeverMapProps): JSX.Element {
  const { t, language }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const key: string = `${props.featureId}:${round}`;
  const map: Loaded<Wire<LeverMapData>> = useLoader((): Promise<Wire<LeverMapData>> => fetchLeverMap(props.featureId), `levers:${key}`);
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
  const proposals: Wire<Suggestion>[] = (pending.data ?? []).filter(
    (item: Wire<Suggestion>): boolean => item.payload.kind === "lever-range" || item.payload.kind === "lever-link",
  );

  return (
    <div className="stack">
      <section className="panel stack-tight">
        <div>
          <h2>{t("levers.title", { product: data.productName })}</h2>
          <p className="small muted">
            {data.result === null
              ? t("levers.cantRun")
              : t("levers.subtitle", { months: data.horizonMonths, today: formatMoneyCompact(data.result, language) })}
          </p>
        </div>
        {!data.profileSigned && <p className="notice small">{t("levers.noProfile")}</p>}
        {data.missing.length > 0 && (
          <p className="warning small">
            {t("levers.missing", { levers: data.missing.map((id: Wire<LeverMapData>["missing"][number]): string => t(`lever.name.${id}`)).join(", ") })}
          </p>
        )}
        {data.ranked.length > 0 && <SwingChart ranked={data.ranked} />}
      </section>
      {proposals.length > 0 && <Proposals proposals={proposals} user={props.user} onDecided={changed} />}
      {data.ranked.length > 0 && (
        <section className="panel stack-tight" id={ANCHORS.leverList}>
          <h2>{t("levers.listTitle")}</h2>
          <p className="small muted">{t("levers.listSub")}</p>
          <ol className="lever-list">
            {data.ranked.map(
              (item: Wire<RankedLever>, index: number): JSX.Element => (
                <LeverRow key={item.lever.id} item={item} rank={index + 1} />
              ),
            )}
          </ol>
        </section>
      )}
    </div>
  );
}

interface SwingChartProps {
  ranked: Wire<RankedLever>[];
}

// One horizontal bar per lever: the size of its change. The bars only draw
// the model's numbers, so the number given to the chart can be a plain
// JavaScript number (pixels don't need decimals); every number written on
// screen comes from the exact text.
function SwingChart(props: SwingChartProps): JSX.Element {
  const { t, language }: Text = useText();
  const rows: ChartRow[] = props.ranked.map(
    (item: Wire<RankedLever>): ChartRow => ({
      name: t(`lever.name.${item.lever.id}`),
      size: Math.abs(Number(item.swing)),
      linked: item.link !== null,
    }),
  );
  return (
    <div className="lever-chart" style={{ height: `${rows.length * 34 + 30}px` }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
          <XAxis
            type="number"
            tickFormatter={(value: number): string => formatMoneyCompact(String(Math.round(value)), language)}
            tick={{ fontSize: 11 }}
          />
          <YAxis type="category" dataKey="name" width={210} tick={{ fontSize: 12 }} />
          <Bar dataKey="size" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface ChartRow {
  name: string;
  size: number;
  linked: boolean;
}

interface LeverRowProps {
  item: Wire<RankedLever>;
  rank: number;
}

// A lever: name, label, today's value, its range and where it comes from,
// the change in the result; the feature's reason when it moves it. Opens to
// show source, owner, confidence and date.
function LeverRow(props: LeverRowProps): JSX.Element {
  const { t, language }: Text = useText();
  const lever: Wire<Lever> = props.item.lever;
  const range: Wire<Lever>["range"] = lever.range;
  return (
    <li className={props.item.link === null ? "lever" : "lever linked"}>
      <details>
        <summary>
          <span className="lever-rank">{props.rank}</span>
          <span className="lever-name">{t(`lever.name.${lever.id}`)}</span>
          <span className={`chip label-${lever.label}`}>{t(`levers.label.${lever.label}`)}</span>
          <span className="lever-today">{formatLever(lever.value, lever.id, language)}</span>
          <span className="lever-range small">
            {formatLever(range.low, lever.id, language)} – {formatLever(range.high, lever.id, language)}{" "}
            <span className={range.origin === "default" ? "chip warn-chip" : "chip"}>{t(`levers.origin.${range.origin}`)}</span>
          </span>
          <span className="lever-change num">{formatMoneyCompact(props.item.swing, language)}</span>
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
      {props.item.link !== null && <p className="lever-link small">{t("levers.moves", { why: props.item.link.why })}</p>}
    </li>
  );
}

interface ProposalsProps {
  proposals: Wire<Suggestion>[];
  user: Wire<User>;
  onDecided: () => void;
}

// What the analyst proposes for the map: suggested content looks different
// (dashed), and nothing counts until the PM accepts it (core principle 3).
function Proposals(props: ProposalsProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="panel stack-tight" id={ANCHORS.leverProposals}>
      <h2>{t("levers.proposalsTitle")}</h2>
      <p className="small muted">{t("levers.proposalsSub")}</p>
      {props.proposals.map(
        (proposal: Wire<Suggestion>): JSX.Element => (
          <ProposalCard key={proposal.id} proposal={proposal} user={props.user} onDecided={props.onDecided} />
        ),
      )}
    </section>
  );
}

interface ProposalCardProps {
  proposal: Wire<Suggestion>;
  user: Wire<User>;
  onDecided: () => void;
}

function ProposalCard(props: ProposalCardProps): JSX.Element | null {
  const { t, language }: Text = useText();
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
    body = (
      <>
        <p>
          <strong>{t(`lever.name.${payload.lever}`)}</strong>: {formatLever(payload.low, payload.lever, language)} –{" "}
          {formatLever(payload.high, payload.lever, language)}
        </p>
        <p className="small">{payload.why}</p>
        <p className="small muted">
          {t("inbox.sources")}: {payload.source} ({payload.date})
        </p>
      </>
    );
  } else if (payload.kind === "lever-link") {
    body = (
      <>
        <p>
          <strong>{t("inbox.movesLever", { lever: t(`lever.name.${payload.lever}`) })}</strong>
        </p>
        <p className="small">{payload.why}</p>
      </>
    );
  } else {
    return null;
  }

  return (
    <article className="card suggestion stack-tight">
      <p className="eyebrow">{t(`inbox.kind.${payload.kind}`)}</p>
      {body}
      <div className="actions" hidden={!canEdit}>
        <button className="primary" type="button" onClick={(): void => void decide(true)}>
          {t("levers.accept")}
        </button>
        <button type="button" onClick={(): void => void decide(false)}>
          {t("levers.reject")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </article>
  );
}
