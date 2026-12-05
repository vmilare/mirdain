import { useState } from "react";
import type { JSX } from "react";
import type { ForecastDecision, ForecastStatus } from "../../../src/domain/forecast.ts";
import { addToForecast, fetchForecast, removeFromForecast } from "../api.ts";
import { formatDate } from "../format.ts";
import { loadSelections, saveSelections, switchedOn } from "../feature-selection.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { LandingPanel } from "./LandingPanel.tsx";

// The last decision on a feature, after its pitch (founder, 2026-12-04):
// does it join the company forecast? Only a feature in the forecast can be
// switched on in Company projections. It joins with its newest frozen
// version and keeps it until someone moves it to a newer one. The PM or
// the Head of Product decides; Finance reads.

export interface ForecastPanelProps {
  featureId: string;
  // Not Finance.
  canDecide: boolean;
  // Bumped when a new version is frozen, so the panel reads it again.
  round: number;
  navigate: (route: Route) => void;
}

export function ForecastPanel(props: ForecastPanelProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const [changes, setChanges]: State<number> = useState<number>(0);
  const [error, setError]: State<string> = useState<string>("");
  const loaded: Loaded<Wire<ForecastStatus>> = useLoader((): Promise<Wire<ForecastStatus>> => fetchForecast(props.featureId), `forecast:${props.featureId}:${props.round}:${changes}`);
  const status: Wire<ForecastStatus> | null = loaded.data;
  if (status === null) {
    return null;
  }
  const current: Wire<ForecastDecision> | null = status.current;
  const inForecast: boolean = current !== null && current.included;
  const newer: boolean = inForecast && status.newestFrozen !== null && current?.version !== status.newestFrozen;

  function decide(work: Promise<Wire<ForecastStatus>>): void {
    work
      .then((): void => {
        setError("");
        setChanges((previous: number): number => previous + 1);
      })
      .catch((caught: unknown): void => setError(describeError(caught)));
  }

  function openProjections(): void {
    saveSelections(switchedOn(loadSelections(), props.featureId));
    props.navigate({ page: "company", section: "projections" });
  }

  return (
    <section className="panel stack-tight no-print forecast-panel">
      <div>
        <h2>{t("forecast.title")}</h2>
        <p className="small muted">{t("forecast.sub")}</p>
      </div>
      {status.newestFrozen === null && <p className="small muted">{t("forecast.freezeFirst")}</p>}
      {current !== null && <p>{decisionText(current, t, language)}</p>}
      {!props.canDecide && current === null && status.newestFrozen !== null && <p className="small muted">{t("forecast.notYet")}</p>}
      <div className="actions">
        {props.canDecide && !inForecast && (
          <button type="button" className="primary" disabled={status.newestFrozen === null} onClick={(): void => decide(addToForecast(props.featureId))}>
            {t("forecast.add", { version: status.newestFrozen ?? 1 })}
          </button>
        )}
        {props.canDecide && newer && (
          <button type="button" className="primary" onClick={(): void => decide(addToForecast(props.featureId))}>
            {t("forecast.useNewer", { version: status.newestFrozen ?? 1 })}
          </button>
        )}
        {inForecast && (
          <button type="button" onClick={openProjections}>
            {t("forecast.open")}
          </button>
        )}
        {props.canDecide && inForecast && (
          <button type="button" onClick={(): void => decide(removeFromForecast(props.featureId))}>
            {t("forecast.remove")}
          </button>
        )}
      </div>
      {error !== "" && <p className="error small">{error}</p>}
      {status.newestFrozen !== null && <LandingPanel featureId={props.featureId} canDecide={props.canDecide} />}
      {status.history.length > 1 && <History history={status.history} />}
    </section>
  );
}

function decisionText(decision: Wire<ForecastDecision>, t: Text["t"], language: Text["language"]): string {
  const date: string = formatDate(decision.decidedOn, language);
  if (decision.included) {
    return t("forecast.in", { version: decision.version ?? 1, name: decision.decidedBy, date: date });
  }
  return t("forecast.out", { name: decision.decidedBy, date: date });
}

// Every earlier decision, newest first.
function History(props: { history: Wire<ForecastDecision[]> }): JSX.Element {
  const { t, language }: Text = useText();
  const earlier: Wire<ForecastDecision>[] = props.history.slice(0, -1).reverse();
  return (
    <details className="small">
      <summary>{t("forecast.history", { count: earlier.length })}</summary>
      <ul className="list-plain stack-tight">
        {earlier.map(
          (decision: Wire<ForecastDecision>, index: number): JSX.Element => (
            <li key={index} className="muted">
              {decisionText(decision, t, language)}
            </li>
          ),
        )}
      </ul>
    </details>
  );
}
