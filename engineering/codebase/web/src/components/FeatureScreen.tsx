import { useState } from "react";
import type { ForecastStatus } from "../../../src/domain/forecast.ts";
import type { JSX } from "react";
import type { DecisionEntry, StepCheck } from "../../../src/domain/journey.ts";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStep, User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchDecisions, fetchFeature, fetchStepCheck, fetchForecast } from "../api.ts";
import { CanEditContext, useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import { loadSelections, saveSelections, switchedOn } from "../feature-selection.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { BriefScreen } from "./BriefScreen.tsx";
import { FeatureGoalsPanel } from "./FeatureGoalsPanel.tsx";
import { AllDecisions, ReopenStep } from "./DecisionRecord.tsx";
import { FinishStep, Journey } from "./Journey.tsx";
import { ValueSizingScreen } from "./ValueSizingScreen.tsx";
import { PitchScreen } from "./PitchScreen.tsx";
import { LeverMapScreen } from "./LeverMap.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface FeatureScreenProps {
  featureId: string;
  // The step the address bar asks for; null opens the step the feature is at.
  step: ImplementationStep | null;
  navigate: (route: Route) => void;
  user: Wire<User>;
  // For the brief's "what we already know"; null before company setup.
  companyName: string | null;
  // A move changes the step the sidebar and the product page show.
  onChanged: () => void;
}

// One feature (PRD 01, R4 and R16): where it sits, then its journey as the
// page's only menu (decision log, 2026-11-20). The current step opens to
// work on, with what's left to finish it at the foot. A finished step opens
// its own screen, read-only, with a way to reopen it. The decisions aren't
// shown step by step (decision log, 2026-11-30): Claude reads them through
// the MCP server, and once the feature reaches the pitch, "Show all
// decisions" lists them in one place.
export function FeatureScreen(props: FeatureScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const key: string = `${props.featureId}:${round}`;
  const loaded: Loaded<Wire<FeatureView>> = useLoader((): Promise<Wire<FeatureView>> => fetchFeature(props.featureId), `feature:${key}`);
  const check: Loaded<Wire<StepCheck>> = useLoader((): Promise<Wire<StepCheck>> => fetchStepCheck(props.featureId), `step:${key}`);
  // Only a feature in the company forecast opens in Company projections.
  const forecast: Loaded<Wire<ForecastStatus>> = useLoader((): Promise<Wire<ForecastStatus>> => fetchForecast(props.featureId), `forecast-link:${key}`);
  const inForecast: boolean = forecast.data?.current?.included === true;
  const decisions: Loaded<Wire<DecisionEntry[]>> = useLoader(
    (): Promise<Wire<DecisionEntry[]>> => fetchDecisions(props.featureId),
    `decisions:${key}`,
  );
  // Finance reads everything; nobody edits a finished step.
  const canEditByRole: boolean = useCanEdit();
  const [showingAll, setShowingAll]: State<boolean> = useState<boolean>(false);

  // An answer saved or a proposal decided may finish the step.
  function changed(): void {
    setRound((previous: number): number => previous + 1);
  }

  function open(step: ImplementationStep): void {
    setShowingAll(false);
    props.navigate({ page: "feature", featureId: props.featureId, step: step });
  }

  // Finishing and reopening both move the feature, and open where it went.
  function moved(view: Wire<FeatureView>): void {
    changed();
    props.onChanged();
    open(view.status.current.step);
  }

  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const view: Wire<FeatureView> = loaded.data;
  const current: ImplementationStep = view.status.current.step;
  const shown: ImplementationStep = stepToShow(props.step, current);
  const isFinishedStep: boolean = shown !== current;
  // Every decision is made by the pitch: the brief, the lever map and
  // ideation are finished.
  const decisionsAreMade: boolean = IMPLEMENTATION_STEPS.indexOf(current) >= IMPLEMENTATION_STEPS.indexOf("pitch");

  return (
    <div className="stack">
      <div className="feature-head">
        <p className="crumbs">
          <RouteLink to={{ page: "features", section: "all" }} navigate={props.navigate}>
            {t("nav.features")}
          </RouteLink>
          {" / "}
          <RouteLink to={{ page: "product", productId: view.product.id }} navigate={props.navigate}>
            {view.product.name}
          </RouteLink>
          {" / "}
          <span>{view.feature.name}</span>
        </p>
      </div>
      <div className="no-print">
        <Journey status={view.status} open={shown} onOpen={open} />
      </div>
      {decisionsAreMade && (
        <div className="actions no-print">
          <button type="button" onClick={(): void => setShowingAll(!showingAll)}>
            {showingAll ? t("journey.record.backTo", { step: t(`status.step.${shown}`) }) : t("journey.record.showAll")}
          </button>
          {inForecast && (
            <button type="button" onClick={(): void => openInProjections(view.feature.id, props.navigate)}>
              {t("journey.openProjections")}
            </button>
          )}
        </div>
      )}
      {!showingAll && <FeatureGoalsPanel key={key} featureId={view.feature.id} canReview={props.user.role !== "finance"} onChanged={changed} />}
      {showingAll && decisions.data !== null && <AllDecisions decisions={decisions.data} />}
      {!showingAll && (
        <>
          {isFinishedStep && <p className="notice small">{t("journey.record.lookOnly")}</p>}
          <CanEditContext.Provider value={canEditByRole && !isFinishedStep}>
            <StepScreen step={shown} view={view} user={props.user} companyName={props.companyName} onChanged={changed} navigate={props.navigate} />
          </CanEditContext.Provider>
          {!isFinishedStep && check.data !== null && check.data.step === current && (
            <FinishStep featureId={view.feature.id} check={check.data} onFinished={moved} />
          )}
          {/* Keyed by step, so a half-typed reason doesn't follow the PM to
              another step. */}
          {isFinishedStep && <ReopenStep key={`reopen-${shown}`} featureId={view.feature.id} step={shown} onReopened={moved} />}
        </>
      )}
    </div>
  );
}

// A feature in the company forecast (ForecastPanel.tsx) opens Company
// projections with it switched on.
function openInProjections(featureId: string, navigate: (route: Route) => void): void {
  saveSelections(switchedOn(loadSelections(), featureId));
  navigate({ page: "company", section: "projections" });
}

// The step the address bar asks for, unless it's past the feature's step:
// a locked step can't be opened, even by typing its address.
function stepToShow(asked: ImplementationStep | null, current: ImplementationStep): ImplementationStep {
  if (asked === null || IMPLEMENTATION_STEPS.indexOf(asked) > IMPLEMENTATION_STEPS.indexOf(current)) {
    return current;
  }
  return asked;
}

interface StepScreenProps {
  step: ImplementationStep;
  view: Wire<FeatureView>;
  user: Wire<User>;
  companyName: string | null;
  onChanged: () => void;
  navigate: (route: Route) => void;
}

function StepScreen(props: StepScreenProps): JSX.Element {
  switch (props.step) {
    case "brief":
      return <BriefScreen view={props.view} companyName={props.companyName} user={props.user} onChanged={props.onChanged} />;
    case "lever-map":
      return (
        <LeverMapScreen
          featureId={props.view.feature.id}
          initiativeId={props.view.feature.initiativeId}
          user={props.user}
          onChanged={props.onChanged}
        />
      );
    case "ideation":
      return <ValueSizingScreen featureId={props.view.feature.id} user={props.user} onChanged={props.onChanged} />;
    case "pitch":
    case "approved":
      return <PitchScreen featureId={props.view.feature.id} user={props.user} onChanged={props.onChanged} navigate={props.navigate} />;
  }
}

