import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { LineTarget } from "../../../src/model/company/financials.ts";
import type { FeatureLanding, LandingOption } from "../../../src/service/feature-landing-service.ts";
import { fetchLanding, saveLanding } from "../api.ts";
import { formatDate } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// Where the feature's money lands on its product's P&L (founder,
// 2026-12-04, "4B"): its revenue on a revenue line, its costs on a cost
// line, the product's own lines included. Company projections then show
// the feature inside those lines.

export function LandingPanel(props: { featureId: string; canDecide: boolean }): JSX.Element | null {
  const { t, language }: Text = useText();
  const [changes, setChanges]: State<number> = useState<number>(0);
  const [error, setError]: State<string> = useState<string>("");
  const loaded: Loaded<Wire<FeatureLanding>> = useLoader((): Promise<Wire<FeatureLanding>> => fetchLanding(props.featureId), `landing:${props.featureId}:${changes}`);
  const landing: Wire<FeatureLanding> | null = loaded.data;
  if (landing === null) {
    return null;
  }

  function choose(revenue: LineTarget, cost: LineTarget): void {
    saveLanding(props.featureId, { revenueLineId: revenue.lineId, costCategory: cost.category, costLineId: cost.lineId })
      .then((): void => {
        setError("");
        setChanges((previous: number): number => previous + 1);
      })
      .catch((caught: unknown): void => setError(describeError(caught)));
  }

  return (
    <div className="stack-tight landing">
      <h3>{t("landing.title")}</h3>
      <p className="small muted">{t("landing.sub")}</p>
      <div className="landing-choices">
        <label>
          {t("landing.revenue")}
          <select
            disabled={!props.canDecide}
            value={keyOf(landing.revenueLine)}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => choose(targetOf(landing.options.revenue, event.target.value, landing.revenueLine), landing.costLine)}
          >
            {landing.options.revenue.map(
              (option: Wire<LandingOption>): JSX.Element => (
                <option key={keyOf(option.target)} value={keyOf(option.target)}>
                  {optionLabel(option, t)}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          {t("landing.costs")}
          <select
            disabled={!props.canDecide}
            value={keyOf(landing.costLine)}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => choose(landing.revenueLine, targetOf(landing.options.cost, event.target.value, landing.costLine))}
          >
            {landing.options.cost.map(
              (option: Wire<LandingOption>): JSX.Element => (
                <option key={keyOf(option.target)} value={keyOf(option.target)}>
                  {optionLabel(option, t)}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
      <p className="small muted">
        {landing.decided === null ? t("landing.default") : t("landing.decided", { name: landing.decided.by, date: formatDate(landing.decided.on, language) })}
      </p>
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}

function keyOf(target: LineTarget): string {
  return `${target.category}|${target.lineId ?? ""}`;
}

function targetOf(options: Wire<LandingOption>[], key: string, fallback: LineTarget): LineTarget {
  const found: Wire<LandingOption> | undefined = options.find((option: Wire<LandingOption>): boolean => keyOf(option.target) === key);
  return found === undefined ? fallback : found.target;
}

// A standard line by its type's name; an own line as "Name (type)".
function optionLabel(option: Wire<LandingOption>, t: Text["t"]): string {
  const type: string = t(`company.lines.${option.target.category}`);
  if (option.name === null) {
    return type;
  }
  return t("landing.ownOption", { name: option.name, type: type });
}
