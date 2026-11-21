import { useState } from "react";
import type { JSX } from "react";
import type { DecisionEntry, StepCheck } from "../../../src/domain/journey.ts";
import { IMPLEMENTATION_STEPS } from "../../../src/domain/portfolio.ts";
import type { ImplementationStep, User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchDecisions, fetchFeature, fetchStepCheck } from "../api.ts";
import { formatDate } from "../format.ts";
import { CanEditContext, useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { BriefScreen } from "./BriefScreen.tsx";
import { DecisionRecord, ReopenStep } from "./DecisionRecord.tsx";
import { FinishStep, Journey } from "./Journey.tsx";
import { IdeationScreen } from "./IdeationScreen.tsx";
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
// to look at: its decisions, its screen read-only, and a way to reopen it.
export function FeatureScreen(props: FeatureScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const key: string = `${props.featureId}:${round}`;
  const loaded: Loaded<Wire<FeatureView>> = useLoader((): Promise<Wire<FeatureView>> => fetchFeature(props.featureId), `feature:${key}`);
  const check: Loaded<Wire<StepCheck>> = useLoader((): Promise<Wire<StepCheck>> => fetchStepCheck(props.featureId), `step:${key}`);
  const decisions: Loaded<Wire<DecisionEntry[]>> = useLoader(
    (): Promise<Wire<DecisionEntry[]>> => fetchDecisions(props.featureId),
    `decisions:${key}`,
  );
  // Finance reads everything; nobody edits a finished step.
  const canEditByRole: boolean = useCanEdit();

  // An answer saved or a proposal decided may finish the step.
  function changed(): void {
    setRound((previous: number): number => previous + 1);
  }

  function open(step: ImplementationStep): void {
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
      <Journey status={view.status} open={shown} onOpen={open} />
      {isFinishedStep && <p className="notice small">{t("journey.record.lookOnly")}</p>}
      {decisions.data !== null && <DecisionRecord key={shown} step={shown} decisions={decisions.data} open={isFinishedStep} />}
      <CanEditContext.Provider value={canEditByRole && !isFinishedStep}>
        <StepScreen step={shown} view={view} user={props.user} companyName={props.companyName} onChanged={changed} />
      </CanEditContext.Provider>
      {!isFinishedStep && check.data !== null && check.data.step === current && (
        <FinishStep featureId={view.feature.id} check={check.data} onFinished={moved} />
      )}
      {isFinishedStep && <ReopenStep key={shown} featureId={view.feature.id} step={shown} onReopened={moved} />}
    </div>
  );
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
}

function StepScreen(props: StepScreenProps): JSX.Element {
  switch (props.step) {
    case "idea":
      return <IdeaScreen view={props.view} />;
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
      return (
        <IdeationScreen
          featureId={props.view.feature.id}
          initiativeId={props.view.feature.initiativeId}
          user={props.user}
          onChanged={props.onChanged}
        />
      );
    case "pitch":
    case "approved":
      return <ComingScreen step={props.step} />;
  }
}

interface IdeaScreenProps {
  view: Wire<FeatureView>;
}

// The idea as it was proposed: its name, what it is, who proposed it.
function IdeaScreen(props: IdeaScreenProps): JSX.Element {
  const { t, language }: Text = useText();
  const feature: Wire<FeatureView>["feature"] = props.view.feature;
  return (
    <section className="panel stack-tight">
      <span className="eyebrow">{t("journey.idea.eyebrow")}</span>
      <h2>{feature.name}</h2>
      {feature.description === "" ? <p className="muted">{t("journey.idea.noDescription")}</p> : <p>{feature.description}</p>}
      <p className="small muted">{t("journey.idea.proposedBy", { name: feature.createdBy, date: formatDate(feature.createdOn, language) })}</p>
    </section>
  );
}

interface ComingScreenProps {
  step: "pitch" | "approved";
}

// Steps whose screens come with PRDs 05 and 06.
function ComingScreen(props: ComingScreenProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="panel stack-tight">
      <h2>{t(`status.step.${props.step}`)}</h2>
      <p className="muted">{t(`journey.coming.${props.step}`)}</p>
    </section>
  );
}
