import { useState } from "react";
import type { JSX } from "react";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStatus, ImplementationStep, StatusChange } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { moveFeature } from "../api.ts";
import { formatDate } from "../format.ts";
import { messageOf, useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// Where an initiative is, from idea to the CFO's approval (PRD 01, R16).

function indexOf(step: ImplementationStep): number {
  return IMPLEMENTATION_STEPS.indexOf(step);
}

export interface StepMeterProps {
  status: Wire<StatusChange>;
}

// A compact meter for lists: one bar per step, filled up to the current
// one, then the step's name and since when. Color is never the only
// signal: the step is always written.
export function StepMeter(props: StepMeterProps): JSX.Element {
  const { t, language }: Text = useText();
  const current: number = indexOf(props.status.step);
  return (
    <span className="step-meter">
      <span className="steps" aria-hidden="true">
        {IMPLEMENTATION_STEPS.map(
          (step: ImplementationStep, index: number): JSX.Element => (
            <i key={step} className={index <= current ? "on" : ""} />
          ),
        )}
      </span>
      <span>
        {t("status.stepSince", { step: t(`status.step.${props.status.step}`), date: formatDate(props.status.changedOn, language) })}
      </span>
    </span>
  );
}

export interface JourneyProps {
  featureId: string;
  status: Wire<ImplementationStatus>;
  onMoved: (view: Wire<FeatureView>) => void;
}

// The feature page's view: every step with the current one marked, who
// moved it there and when, buttons to move it, and the earlier moves.
export function Journey(props: JourneyProps): JSX.Element {
  const { t, language }: Text = useText();
  const [error, setError]: State<string> = useState<string>("");
  const [moving, setMoving]: State<boolean> = useState<boolean>(false);
  const canEdit: boolean = useCanEdit();
  const current: Wire<StatusChange> = props.status.current;
  const index: number = indexOf(current.step);
  const previous: ImplementationStep | undefined = IMPLEMENTATION_STEPS[index - 1];
  const next: ImplementationStep | undefined = IMPLEMENTATION_STEPS[index + 1];

  async function move(direction: "next" | "previous"): Promise<void> {
    setMoving(true);
    try {
      props.onMoved(await moveFeature(props.featureId, direction));
      setError("");
    } catch (caught: unknown) {
      setError(messageOf(caught));
    }
    setMoving(false);
  }

  return (
    <div className="panel journey-panel">
      <div className="journey-top">
        <span className="eyebrow">{t("status.journey")}</span>
        <ol className="journey" aria-label={t("status.journey")}>
          {IMPLEMENTATION_STEPS.map(
            (step: ImplementationStep, stepIndex: number): JSX.Element => (
              <li key={step} aria-current={step === current.step ? "step" : undefined} className={stepIndex < index ? "done" : ""}>
                {t(`status.step.${step}`)}
              </li>
            ),
          )}
        </ol>
      </div>
      <div className="journey-bottom">
        <span className="small muted">
          {t("status.movedBy", { name: current.changedBy, date: formatDate(current.changedOn, language) })}
        </span>
        <span className="actions-inline">
          {canEdit && previous !== undefined && (
            <button type="button" disabled={moving} onClick={(): void => void move("previous")}>
              {t("status.backTo", { step: t(`status.step.${previous}`) })}
            </button>
          )}
          {canEdit && next !== undefined && (
            <button type="button" className="primary" disabled={moving} onClick={(): void => void move("next")}>
              {t("status.moveTo", { step: t(`status.step.${next}`) })}
            </button>
          )}
        </span>
      </div>
      {error !== "" && <p className="error">{error}</p>}
      {props.status.history.length > 0 && (
        <details className="small muted">
          <summary>{t("status.earlier", { count: props.status.history.length })}</summary>
          <ul className="list-plain journey-history">
            {props.status.history.map(
              (change: Wire<StatusChange>, changeIndex: number): JSX.Element => (
                <li key={changeIndex}>
                  {t("status.historyLine", {
                    step: t(`status.step.${change.step}`),
                    name: change.changedBy,
                    date: formatDate(change.changedOn, language),
                  })}
                </li>
              ),
            )}
          </ul>
        </details>
      )}
    </div>
  );
}
