import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { AssumptionKey } from "../../../src/domain/assumption.ts";
import type { LeverId } from "../../../src/domain/levers.ts";
import type { AssumptionView, CaseView } from "../../../src/service/case-service.ts";
import { keepValue } from "../api.ts";
import { formatValue } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import { positionOf, rangeOf, STEPS, valueAt } from "../slider.ts";
import type { SliderRange } from "../slider.ts";
import type { Explored } from "../what-if.ts";
import type { Wire } from "../wire.ts";
import { ANCHORS } from "../jump.ts";
import { describeError } from "./form-helpers.tsx";

// The feature's bet (PRD 05, R5, R6): its own assumptions, each under the
// lever of the business it moves, or under the feature's investment. Each
// has a slider for its base value; moving it only explores (the parent
// reruns the model in the browser). "Keep this value" saves it, with a
// reason, as a new revision.

export interface FeatureBetProps {
  view: Wire<CaseView>;
  explored: Explored;
  // Levers the PM linked to this feature on the lever map.
  linked: LeverId[];
  onExplore: (key: AssumptionKey, value: string | null) => void;
  // A value was kept: the case reloads.
  onKept: () => void;
}

export function FeatureBet(props: FeatureBetProps): JSX.Element {
  const { t }: Text = useText();
  const groups: Map<LeverId | null, Wire<AssumptionView>[]> = groupByLever(props.view.assumptions);
  return (
    <section className="panel stack-tight" id={ANCHORS.featureBet}>
      <div>
        <h2>{t("ideation.bet.title")}</h2>
        <p className="small muted">{t("ideation.bet.sub")}</p>
      </div>
      {Array.from(groups.entries()).map(
        ([lever, items]: [LeverId | null, Wire<AssumptionView>[]]): JSX.Element => (
          <div key={lever ?? "investment"} className="bet-group">
            <h3 className="eyebrow">
              {lever === null ? t("ideation.bet.investment") : t(`lever.name.${lever}`)}
              {lever !== null && props.linked.includes(lever) && <span className="chip">{t("ideation.bet.linked")}</span>}
            </h3>
            {items.map(
              (item: Wire<AssumptionView>): JSX.Element => (
                <AssumptionSlider
                  key={item.assumption.key}
                  item={item}
                  initiativeId={props.view.initiative.id}
                  explored={props.explored.get(item.assumption.key) ?? null}
                  onExplore={props.onExplore}
                  onKept={props.onKept}
                />
              ),
            )}
          </div>
        ),
      )}
    </section>
  );
}

// The feature's assumptions in screen order, grouped by their lever; the
// investment (no lever) comes last.
function groupByLever(assumptions: Wire<AssumptionView>[]): Map<LeverId | null, Wire<AssumptionView>[]> {
  const groups: Map<LeverId | null, Wire<AssumptionView>[]> = new Map();
  const investment: Wire<AssumptionView>[] = [];
  for (const item of assumptions) {
    if (item.origin.kind !== "feature") {
      continue;
    }
    if (item.origin.lever === null) {
      investment.push(item);
      continue;
    }
    const group: Wire<AssumptionView>[] = groups.get(item.origin.lever) ?? [];
    group.push(item);
    groups.set(item.origin.lever, group);
  }
  if (investment.length > 0) {
    groups.set(null, investment);
  }
  return groups;
}

interface AssumptionSliderProps {
  item: Wire<AssumptionView>;
  initiativeId: string;
  // The value being explored, or null when it's the saved one.
  explored: string | null;
  onExplore: (key: AssumptionKey, value: string | null) => void;
  onKept: () => void;
}

function AssumptionSlider(props: AssumptionSliderProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const key: AssumptionKey = props.item.assumption.key;
  const current: Wire<AssumptionView>["assumption"]["current"] = props.item.assumption.current;
  const range: SliderRange | null = rangeOf(current.values.pessimistic, current.values.optimistic);
  const shown: string = props.explored ?? current.values.base;
  const unit: Wire<AssumptionView>["assumption"]["unit"] = props.item.assumption.unit;
  const sliderId: string = `slider-${key}`;

  function slide(event: ChangeEvent<HTMLInputElement>): void {
    if (range === null) {
      return;
    }
    const value: string = valueAt(Number(event.target.value), range);
    props.onExplore(key, value === current.values.base ? null : value);
  }

  return (
    <div className={`bet-row${props.explored !== null ? " is-explored" : ""}`}>
      <label className="bet-label" htmlFor={sliderId}>
        <span>{t(`assumption.label.${key}`)}</span>
        <strong className="num">{formatValue(shown, unit, language)}</strong>
      </label>
      {range === null ? (
        <p className="small muted">{t("ideation.bet.fixed")}</p>
      ) : (
        <input id={sliderId} type="range" min={0} max={STEPS} step={1} value={positionOf(shown, range)} disabled={!canEdit} onChange={slide} />
      )}
      <p className="small muted">
        {t("ideation.bet.meta", { owner: current.owner, confidence: t(`confidence.${current.confidence}`), source: t(`source.${current.source}`) })}
        {props.explored !== null && <> · {t("ideation.bet.was", { value: formatValue(current.values.base, unit, language) })}</>}
      </p>
      {props.explored !== null && canEdit && (
        <KeepValue item={props.item} initiativeId={props.initiativeId} value={props.explored} onKept={props.onKept} onCancel={(): void => props.onExplore(key, null)} />
      )}
    </div>
  );
}

interface KeepValueProps {
  item: Wire<AssumptionView>;
  initiativeId: string;
  value: string;
  onKept: () => void;
  onCancel: () => void;
}

// R6: keeping an explored value asks why. The pessimistic and optimistic
// values stay; the slider can't leave their range, so the base still sits
// between them.
function KeepValue(props: KeepValueProps): JSX.Element {
  const { t, language }: Text = useText();
  const [open, setOpen]: State<boolean> = useState<boolean>(false);
  const [reason, setReason]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const assumption: Wire<AssumptionView>["assumption"] = props.item.assumption;
  const shown: string = formatValue(props.value, assumption.unit, language);

  async function keep(): Promise<void> {
    try {
      await keepValue(props.initiativeId, assumption.key, {
        customer: assumption.customer,
        need: assumption.need,
        values: { pessimistic: assumption.current.values.pessimistic, base: props.value, optimistic: assumption.current.values.optimistic },
        confidence: assumption.current.confidence,
        owner: assumption.current.owner,
        reason: reason,
        source: "ideation",
      });
      setError("");
      props.onKept();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  if (!open) {
    return (
      <div className="actions">
        <button type="button" onClick={(): void => setOpen(true)}>
          {t("ideation.bet.keep")}
        </button>
        <button type="button" className="ghost" onClick={props.onCancel}>
          {t("ideation.strip.reset")}
        </button>
      </div>
    );
  }
  return (
    <div className="stack-tight keep-value">
      <label className="field">
        <span>{t("ideation.bet.keepReason", { value: shown })}</span>
        <textarea rows={2} value={reason} placeholder={t("ideation.bet.keepPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setReason(event.target.value)} />
      </label>
      <div className="actions">
        <button type="button" className="primary" disabled={reason.trim() === ""} onClick={(): void => void keep()}>
          {t("ideation.bet.keepSave")}
        </button>
        <button type="button" className="ghost" onClick={(): void => setOpen(false)}>
          {t("ideation.bet.cancel")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}
