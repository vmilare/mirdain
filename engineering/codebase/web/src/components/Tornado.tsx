import { useId, useState } from "react";
import type { JSX } from "react";
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { LabelProps } from "recharts";
import type { Lever } from "../../../src/domain/levers.ts";
import { formatMoneyCompact } from "../format.ts";
import { formatLever } from "../lever-format.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// A tornado chart (founder, 2026-12-02): one row per key metric, centred on
// today's result. Each metric is moved to the low end of its range, then to
// the high end, the others held at today's value. Each row is the band the
// result can land in: a gradient from pale (the metric at its low end)
// through today to dark (at its high end), with the metric's value written
// at each end. The widest rows matter most, so they go on top.
//
// The model computes every result. The chart turns them into distances from
// today only to place the bars (pixels don't need decimals); every number
// written on screen is the model's exact text.

export interface TornadoBar {
  lever: Wire<Lever>;
  // The result with the metric at each end of its range, and high − low.
  atLow: string;
  atHigh: string;
  swing: string;
}

export interface TornadoProps {
  title: string;
  lead: string;
  // The result with every metric at today's value: the centre line.
  today: string;
  // Only the metrics that can move this result (the model's tree says
  // which), and the names of the ones left out, so the PM knows why.
  bars: TornadoBar[];
  leftOut: string[];
}

interface Row {
  name: string;
  // Distances from today, in BRL, as plain numbers for the drawing only.
  low: number;
  high: number;
  // The metric's value at each end, as written at the end of its bar.
  lowValue: string;
  highValue: string;
}

type End = "low" | "high";

export function Tornado(props: TornadoProps): JSX.Element {
  const { t, language }: Text = useText();
  const [active, setActive]: State<number> = useState<number>(0);
  // Two tornadoes share the page, so each names its own gradients.
  const gradient: string = `band${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const moving: TornadoBar[] = biggestFirst(props.bars);
  const center: number = Number(props.today);
  const rows: Row[] = moving.map(
    (bar: TornadoBar): Row => ({
      name: t(`lever.name.${bar.lever.id}`),
      low: Number(bar.atLow) - center,
      high: Number(bar.atHigh) - center,
      lowValue: formatLever(bar.lever.range.low, bar.lever.id, language),
      highValue: formatLever(bar.lever.range.high, bar.lever.id, language),
    }),
  );
  // Half the axis: the widest band's reach from today.
  const reach: number = widest(rows);
  const shown: TornadoBar | undefined = moving[active] ?? moving[0];
  // On a phone the metric names get less room and the values past the ends
  // more. Read once per render; turning the phone redraws the page anyway.
  const narrow: boolean = window.matchMedia("(max-width: 600px)").matches;

  // The end of a band takes the pale or the dark shade, and its gradient
  // runs from today outwards, left or right of the centre.
  function fillOf(end: End, distance: number): string {
    return `url(#${gradient}-${end}-${distance < 0 ? "left" : "right"})`;
  }

  return (
    <div className="tornado stack-tight">
      <div>
        <h3>{props.title}</h3>
        <p className="small muted">{props.lead}</p>
      </div>
      <div className="tornado-chart" style={{ height: `${rows.length * 34 + 30}px` }}>
        <ResponsiveContainer width="100%" height="100%">
          {/* "sign" stacking puts a negative distance left of the centre and a
              positive one right of it, so each row's two halves grow apart. */}
          <BarChart data={rows} layout="vertical" stackOffset="sign" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <BandGradient id={`${gradient}-low-left`} from="soft" to="mid" />
              <BandGradient id={`${gradient}-low-right`} from="mid" to="soft" />
              <BandGradient id={`${gradient}-high-left`} from="strong" to="mid" />
              <BandGradient id={`${gradient}-high-right`} from="mid" to="strong" />
            </defs>
            {/* Centred on today, with room past the widest band for its values. */}
            <XAxis
              type="number"
              domain={[-reach * (narrow ? 1.9 : 1.45), reach * (narrow ? 1.9 : 1.45)]}
              ticks={narrow ? [-reach, 0, reach] : [-reach, -reach / 2, 0, reach / 2, reach]}
              interval={0}
              tickFormatter={(value: number): string => formatMoneyCompact(String(Math.round(value)), language)}
              tick={{ fontSize: 11 }}
            />
            <YAxis type="category" dataKey="name" width={narrow ? 96 : 170} tick={{ fontSize: narrow ? 11 : 12 }} />
            <Bar dataKey="low" stackId="metric" isAnimationActive={false} onMouseEnter={(_item: unknown, index: number): void => setActive(index)}>
              {rows.map(
                (row: Row, index: number): JSX.Element => (
                  <Cell key={index} fill={fillOf("low", row.low)} />
                ),
              )}
              <LabelList dataKey={(row: Row): string => endText(row, "low")} content={(label: LabelProps): JSX.Element | null => <EndLabel label={label} />} />
            </Bar>
            <Bar dataKey="high" stackId="metric" isAnimationActive={false} onMouseEnter={(_item: unknown, index: number): void => setActive(index)}>
              {rows.map(
                (row: Row, index: number): JSX.Element => (
                  <Cell key={index} fill={fillOf("high", row.high)} />
                ),
              )}
              <LabelList dataKey={(row: Row): string => endText(row, "high")} content={(label: LabelProps): JSX.Element | null => <EndLabel label={label} />} />
            </Bar>
            <ReferenceLine x={0} className="tornado-center" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="band-legend small" aria-hidden="true">
        <span>{t("levers.chart.low")}</span>
        <span className="band-strip" />
        <span>{t("levers.chart.high")}</span>
        <span className="band-today">{t("levers.chart.today")}</span>
      </div>
      {shown !== undefined && (
        <p className="tornado-readout small" aria-live="polite">
          {t("levers.chart.readout", {
            lever: t(`lever.name.${shown.lever.id}`),
            low: formatLever(shown.lever.range.low, shown.lever.id, language),
            atLow: formatMoneyCompact(shown.atLow, language),
            high: formatLever(shown.lever.range.high, shown.lever.id, language),
            atHigh: formatMoneyCompact(shown.atHigh, language),
          })}
        </p>
      )}
      {props.leftOut.length > 0 && <p className="small muted">{t("levers.chart.notIn", { levers: props.leftOut.join(", ") })}</p>}
    </div>
  );
}

interface BandGradientProps {
  id: string;
  // The shade at the bar's left edge and at its right edge.
  from: Shade;
  to: Shade;
}

type Shade = "soft" | "mid" | "strong";

const SHADES: Record<Shade, string> = { soft: "var(--data-soft)", mid: "var(--data-mid)", strong: "var(--data)" };

// A left-to-right gradient over one bar. Both halves of a band meet at the
// middle shade on today's line, so the band reads as one strip.
function BandGradient(props: BandGradientProps): JSX.Element {
  return (
    <linearGradient id={props.id} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" style={{ stopColor: SHADES[props.from] }} />
      <stop offset="100%" style={{ stopColor: SHADES[props.to] }} />
    </linearGradient>
  );
}

// Which way a half of the band goes from today, then the metric's value at
// its end, as one text: "<0.63%" for a half going left, ">0.77%" for one
// going right, "" for a half with no length (today is that end of the
// range). Recharts numbers labels without the empty halves, so a label
// can't look its row up by position; it carries what it needs instead.
function endText(row: Row, end: End): string {
  const distance: number = end === "low" ? row.low : row.high;
  if (distance === 0) {
    return "";
  }
  return `${distance < 0 ? "<" : ">"}${end === "low" ? row.lowValue : row.highValue}`;
}

interface EndLabelProps {
  label: LabelProps;
}

// The metric's value just past the outer end of its half of the band.
function EndLabel(props: EndLabelProps): JSX.Element | null {
  const text: string = typeof props.label.value === "string" ? props.label.value : "";
  const box: Box | null = boxOf(props.label);
  if (text === "" || box === null) {
    return null;
  }
  const goesLeft: boolean = text.startsWith("<");
  const left: number = Math.min(box.x, box.x + box.width);
  const right: number = Math.max(box.x, box.x + box.width);
  return (
    <text
      className="tornado-end"
      x={goesLeft ? left - 4 : right + 4}
      y={box.y + box.height / 2}
      textAnchor={goesLeft ? "end" : "start"}
      dominantBaseline="central"
    >
      {text.slice(1)}
    </text>
  );
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Where Recharts drew the bar: its view box, when it's a rectangle.
function boxOf(label: LabelProps): Box | null {
  const view: LabelProps["viewBox"] = label.viewBox;
  if (view === undefined || !("x" in view)) {
    return null;
  }
  return { x: view.x, y: view.y, width: view.width, height: view.height };
}

// Each chart is ranked by its own result: a metric can matter a lot for
// revenue and little for the contribution, or the other way round.
function biggestFirst(bars: TornadoBar[]): TornadoBar[] {
  const sorted: TornadoBar[] = [...bars];
  sorted.sort((a: TornadoBar, b: TornadoBar): number => Math.abs(Number(b.swing)) - Math.abs(Number(a.swing)));
  return sorted;
}

// The widest band's reach from today, on either side. The axis goes a
// little further, to leave room for the values written past the ends.
function widest(rows: Row[]): number {
  let reach: number = 0;
  for (const row of rows) {
    reach = Math.max(reach, Math.abs(row.low), Math.abs(row.high));
  }
  return reach === 0 ? 1 : reach;
}
