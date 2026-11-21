import { useState } from "react";
import type { JSX } from "react";
import type { StepBlocker, StepCheck } from "../../../src/domain/journey.ts";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStatus, ImplementationStep, StatusChange } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { advanceFeature } from "../api.ts";
import { jumpTo, targetsOf } from "../jump.ts";
import { formatDate } from "../format.ts";
import { messageOf, useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text, Translate } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";

// Where a feature is, from idea to the CFO's approval (PRD 01, R16), and
// the menu that opens each step's screen.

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
  status: Wire<ImplementationStatus>;
  // The step whose screen is open.
  open: ImplementationStep;
  onOpen: (step: ImplementationStep) => void;
}

// The feature's only menu (decision log, 2026-11-20): every step of the
// journey, in order. Steps already finished and the one the feature is at
// open their screen; the ones after it stay locked until the step before is
// finished. Done, current and locked are written, not only coloured.
export function Journey(props: JourneyProps): JSX.Element {
  const { t, language }: Text = useText();
  const current: Wire<StatusChange> = props.status.current;
  const currentIndex: number = indexOf(current.step);

  return (
    <nav className="panel journey-panel" aria-label={t("status.journey")}>
      <ol className="journey">
        {IMPLEMENTATION_STEPS.map(
          (step: ImplementationStep, stepIndex: number): JSX.Element => (
            <li key={step}>
              <JourneyStep
                step={step}
                state={stateOf(stepIndex, currentIndex)}
                isOpen={step === props.open}
                onOpen={props.onOpen}
              />
            </li>
          ),
        )}
      </ol>
      <span className="small muted">
        {current.reason === null
          ? t("status.movedBy", { name: current.changedBy, date: formatDate(current.changedOn, language) })
          : t("status.reopenedBy", { name: current.changedBy, date: formatDate(current.changedOn, language), reason: current.reason })}
      </span>
      <StepHistory history={props.status.history} />
    </nav>
  );
}

type StepState = "done" | "current" | "locked";

function stateOf(stepIndex: number, currentIndex: number): StepState {
  if (stepIndex < currentIndex) {
    return "done";
  }
  if (stepIndex === currentIndex) {
    return "current";
  }
  return "locked";
}

interface JourneyStepProps {
  step: ImplementationStep;
  state: StepState;
  isOpen: boolean;
  onOpen: (step: ImplementationStep) => void;
}

// One step as a button. A locked step is a disabled button, so neither the
// mouse nor the keyboard can open it.
function JourneyStep(props: JourneyStepProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <button
      type="button"
      className={`journey-step is-${props.state}`}
      aria-current={props.isOpen ? "step" : undefined}
      disabled={props.state === "locked"}
      onClick={(): void => props.onOpen(props.step)}
    >
      <span className="journey-mark" aria-hidden="true">
        {props.state === "done" ? "✓" : ""}
      </span>
      <span>{t(`status.step.${props.step}`)}</span>
      <span className="journey-state">{t(`status.state.${props.state}`)}</span>
    </button>
  );
}

interface StepHistoryProps {
  history: Wire<StatusChange>[];
}

function StepHistory(props: StepHistoryProps): JSX.Element | null {
  const { t, language }: Text = useText();
  if (props.history.length === 0) {
    return null;
  }
  return (
    <details className="small muted">
      <summary>{t("status.earlier", { count: props.history.length })}</summary>
      <ul className="list-plain journey-history">
        {props.history.map(
          (change: Wire<StatusChange>, changeIndex: number): JSX.Element => (
            <li key={changeIndex}>
              {change.reason === null
                ? t("status.historyLine", { step: t(`status.step.${change.step}`), name: change.changedBy, date: formatDate(change.changedOn, language) })
                : t("status.historyReopened", {
                    step: t(`status.step.${change.step}`),
                    name: change.changedBy,
                    date: formatDate(change.changedOn, language),
                    reason: change.reason,
                  })}
            </li>
          ),
        )}
      </ul>
    </details>
  );
}

export interface FinishStepProps {
  featureId: string;
  check: Wire<StepCheck>;
  // Called with the feature once it has moved to the next step.
  onFinished: (view: Wire<FeatureView>) => void;
}

// At the foot of the current step's screen: what still blocks it, and the
// button that finishes it and opens the next step. The API checks again, so
// a stale screen can't skip a step either.
export function FinishStep(props: FinishStepProps): JSX.Element | null {
  const { t }: Text = useText();
  const [error, setError]: State<string> = useState<string>("");
  const [moving, setMoving]: State<boolean> = useState<boolean>(false);
  const canEdit: boolean = useCanEdit();
  const next: ImplementationStep | undefined = IMPLEMENTATION_STEPS[indexOf(props.check.step) + 1];
  if (next === undefined) {
    return null;
  }
  const blocked: boolean = props.check.blockers.length > 0;

  async function finish(): Promise<void> {
    setMoving(true);
    try {
      props.onFinished(await advanceFeature(props.featureId));
      setError("");
    } catch (caught: unknown) {
      setError(messageOf(caught));
    }
    setMoving(false);
  }

  return (
    <section className={`panel finish-step${blocked ? " is-blocked" : ""}`}>
      <div className="stack-tight">
        <h2>{blocked ? t("journey.notYet", { step: t(`status.step.${props.check.step}`) }) : t("journey.ready", { step: t(`status.step.${props.check.step}`) })}</h2>
        {blocked && (
          <ul className="list-plain finish-blockers">
            {props.check.blockers.map(
              (blocker: Wire<StepBlocker>, index: number): JSX.Element => (
                <li key={index}>
                  {/* A button, not a link: it moves within the page, it doesn't navigate. */}
                  <button type="button" className="link-button" onClick={(): void => void jumpTo(targetsOf(blocker))}>
                    {blockerText(blocker, t)}
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
      {canEdit && (
        <button type="button" className="primary" disabled={blocked || moving} onClick={(): void => void finish()}>
          {t("journey.finish", { step: t(`status.step.${next}`) })}
        </button>
      )}
      {error !== "" && <p className="error">{error}</p>}
    </section>
  );
}

// What one blocker asks the PM to do, in words.
function blockerText(blocker: Wire<StepBlocker>, t: Translate): string {
  switch (blocker.kind) {
    case "brief-check":
      if (blocker.topic === "bar") {
        return t("journey.blocker.bar");
      }
      return t("journey.blocker.answer", { question: t(`brief.q.${blocker.topic}`) });
    case "pending-lever-proposals":
      return t("journey.blocker.proposals", { count: blocker.count });
    case "no-lever-link":
      return t("journey.blocker.noLink");
    case "waiting-cards":
      return t("journey.blocker.cards", { count: blocker.count });
    case "case-missing":
      return t("journey.blocker.caseMissing", { count: blocker.count });
  }
}
