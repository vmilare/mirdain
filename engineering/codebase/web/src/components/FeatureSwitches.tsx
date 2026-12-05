import type { JSX } from "react";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import type { FeatureSelection, ProFormaFeature } from "../../../src/service/company-financials-service.ts";
import { withFeature } from "../feature-selection.ts";
import { formatDate } from "../format.ts";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { RouteLink } from "./RouteLink.tsx";

// The features the pro forma can add (PRD 02, R12): each one off, or on in
// one of its case's three scenarios. Shown in Company projections (pro
// forma and valuation share the choice); each name opens its feature.

const CHOICES: (ScenarioName | null)[] = [null, "pessimistic", "base", "optimistic"];

export interface FeatureSwitchesProps {
  features: Wire<ProFormaFeature[]>;
  selections: FeatureSelection[];
  onChange: (selections: FeatureSelection[]) => void;
  navigate: (route: Route) => void;
}

export function FeatureSwitches(props: FeatureSwitchesProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("proForma.features.title")}</h2>
        <p className="small muted">{t("proForma.features.sub")}</p>
      </div>
      {props.features.length === 0 ? (
        <p className="muted">{t("proForma.features.none")}</p>
      ) : (
        <ul className="list-plain stack-tight">
          {props.features.map(
            (feature: Wire<ProFormaFeature>): JSX.Element => (
              <FeatureSwitch key={feature.featureId} feature={feature} selections={props.selections} onChange={props.onChange} navigate={props.navigate} />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function FeatureSwitch(props: {
  feature: Wire<ProFormaFeature>;
  selections: FeatureSelection[];
  onChange: (selections: FeatureSelection[]) => void;
  navigate: (route: Route) => void;
}): JSX.Element {
  const { t, language }: Text = useText();
  const feature: Wire<ProFormaFeature> = props.feature;
  const current: ScenarioName | null = props.selections.find((item: FeatureSelection): boolean => item.featureId === feature.featureId)?.scenario ?? null;
  const version: string =
    feature.source === "frozen" && feature.version !== null && feature.frozenOn !== null
      ? t("proForma.features.frozen", { version: feature.version, date: formatDate(feature.frozenOn, language) })
      : t("proForma.features.live");
  return (
    <li className="feature-switch">
      <div>
        <RouteLink to={{ page: "feature", featureId: feature.featureId, step: null }} navigate={props.navigate}>
          <strong>{feature.name}</strong>
        </RouteLink>
        <span className="small muted">
          {" "}
          · {feature.productName} · {version}
        </span>
      </div>
      <span className="seg" role="group" aria-label={feature.name}>
        {CHOICES.map(
          (choice: ScenarioName | null): JSX.Element => (
            <button key={choice ?? "off"} type="button" aria-pressed={current === choice} onClick={(): void => props.onChange(withFeature(props.selections, feature.featureId, choice))}>
              {choice === null ? t("proForma.features.off") : t(`scenario.${choice}`)}
            </button>
          ),
        )}
      </span>
    </li>
  );
}
