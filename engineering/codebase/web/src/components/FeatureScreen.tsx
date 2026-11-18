import { useState } from "react";
import type { JSX } from "react";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchFeature } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { CaseScreen } from "./CaseScreen.tsx";
import { Journey } from "./Journey.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface FeatureScreenProps {
  featureId: string;
  navigate: (route: Route) => void;
  user: Wire<User>;
  // A move changes the step the sidebar and the product page show.
  onChanged: () => void;
}

// One feature (PRD 01, R4 and R16): where it sits (product), what it is,
// where it is on its journey, and below it today's case screen, unchanged.
export function FeatureScreen(props: FeatureScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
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
      <CaseScreen initiativeId={view.feature.initiativeId} userName={props.user.name} />
    </div>
  );
}
