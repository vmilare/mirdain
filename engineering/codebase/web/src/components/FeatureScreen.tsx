import { useState } from "react";
import type { JSX } from "react";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchFeature } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { BriefScreen } from "./BriefScreen.tsx";
import { CaseScreen } from "./CaseScreen.tsx";
import { LeverMapScreen } from "./LeverMap.tsx";
import { Journey } from "./Journey.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface FeatureScreenProps {
  featureId: string;
  navigate: (route: Route) => void;
  user: Wire<User>;
  // For the brief's "what we already know"; null before company setup.
  companyName: string | null;
  // A move changes the step the sidebar and the product page show.
  onChanged: () => void;
}

// The brief (PRD 03) is the first thing a feature needs, so it opens there;
// the case's tabs are one click away.
type FeatureTab = "brief" | "levers" | "case";

// One feature (PRD 01, R4 and R16): where it sits (product), what it is,
// where it is on its journey, and below it today's case screen, unchanged.
export function FeatureScreen(props: FeatureScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const [tab, setTab]: State<FeatureTab> = useState<FeatureTab>("brief");
  const loaded: Loaded<Wire<FeatureView>> = useLoader(
    (): Promise<Wire<FeatureView>> => fetchFeature(props.featureId),
    `${props.featureId}:${round}`,
  );

  function onMoved(): void {
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const view: Wire<FeatureView> = loaded.data;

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
        {view.feature.description !== "" && <p className="muted">{view.feature.description}</p>}
      </div>
      <Journey featureId={view.feature.id} status={view.status} onMoved={onMoved} />
      <span className="seg" role="group" aria-label={t("brief.tabBrief")}>
        <button type="button" aria-pressed={tab === "brief"} onClick={(): void => setTab("brief")}>
          {t("brief.tabBrief")}
        </button>
        <button type="button" aria-pressed={tab === "levers"} onClick={(): void => setTab("levers")}>
          {t("brief.tabLevers")}
        </button>
        <button type="button" aria-pressed={tab === "case"} onClick={(): void => setTab("case")}>
          {t("brief.tabCase")}
        </button>
      </span>
      {tab === "brief" && <BriefScreen view={view} companyName={props.companyName} user={props.user} />}
      {tab === "levers" && <LeverMapScreen featureId={view.feature.id} initiativeId={view.feature.initiativeId} user={props.user} />}
      {tab === "case" && <CaseScreen initiativeId={view.feature.initiativeId} userName={props.user.name} />}
    </div>
  );
}
