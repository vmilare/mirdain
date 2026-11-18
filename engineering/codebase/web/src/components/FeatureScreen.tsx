import type { JSX } from "react";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchFeature } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { CaseScreen } from "./CaseScreen.tsx";
import { RouteLink } from "./RouteLink.tsx";

export interface FeatureScreenProps {
  featureId: string;
  navigate: (route: Route) => void;
  user: Wire<User>;
}

// One feature (PRD 01, R4): where it sits (product), what it is, and below
// it today's case screen, unchanged.
export function FeatureScreen(props: FeatureScreenProps): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<FeatureView>> = useLoader(
    (): Promise<Wire<FeatureView>> => fetchFeature(props.featureId),
    props.featureId,
  );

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
          <RouteLink to={{ page: "products" }} navigate={props.navigate}>
            {t("nav.products")}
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
      <CaseScreen initiativeId={view.feature.initiativeId} userName={props.user.name} />
    </div>
  );
}
