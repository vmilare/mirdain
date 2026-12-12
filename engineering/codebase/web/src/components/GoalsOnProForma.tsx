import type { JSX } from "react";
import type { CompanyGoal } from "../../../src/domain/company-goals.ts";
import type { FeatureSelection } from "../../../src/service/company-financials-service.ts";
import type { GoalCheckRow } from "../../../src/service/company-goals-service.ts";
import { fetchCompanyGoals, selectionsText } from "../api.ts";
import type { CompanyGoalsResponse } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { AlignmentTable, GoalStatus, GoalTitle } from "./goal-views.tsx";
import { RouteLink } from "./RouteLink.tsx";

// Company projections: where the company's goals are followed (founder,
// 2026-12-04; Company › Goals went the same day). Each goal on the pro
// forma shown, without and with the features switched on; then every
// product and feature, pro or against each goal, and which features still
// need their PM's review. The goals themselves are declared in Company
// setup.

export function GoalsOnProForma(props: { selections: FeatureSelection[]; navigate: (route: Route) => void }): JSX.Element | null {
  const { t }: Text = useText();
  const key: string = selectionsText(props.selections);
  const loaded: Loaded<Wire<CompanyGoalsResponse>> = useLoader((): Promise<Wire<CompanyGoalsResponse>> => fetchCompanyGoals(props.selections), `goals-on-pro-forma:${key}`);
  const goals: Wire<CompanyGoalsResponse> | null = loaded.data;
  if (goals === null || !goals.checked) {
    return null;
  }
  if (goals.checks.length === 0) {
    return (
      <section className="panel stack-tight">
        <h2>{t("proForma.goals.title")}</h2>
        <p className="small muted">
          {t("companyGoals.none")}{" "}
          <RouteLink to={{ page: "company", section: "setup" }} navigate={props.navigate}>
            {t("companyGoals.toSetup")}
          </RouteLink>
        </p>
      </section>
    );
  }
  const inForce: Wire<CompanyGoal[]> = goals.checks.map((row: Wire<GoalCheckRow>): Wire<CompanyGoal> => row.goal);
  const anyFeature: boolean = goals.checks.some((row: Wire<GoalCheckRow>): boolean => row.withFeatures !== null);
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("proForma.goals.title")}</h2>
        <p className="small muted">
          {t("proForma.goals.sub")}{" "}
          <RouteLink to={{ page: "company", section: "setup" }} navigate={props.navigate}>
            {t("companyGoals.change")}
          </RouteLink>
        </p>
      </div>
      <table className="scenarios-table goal-table">
        <thead>
          <tr>
            <th>{t("companyGoals.goal")}</th>
            <th>{t("proForma.goals.without")}</th>
            {anyFeature && <th>{t("proForma.goals.withFeatures")}</th>}
          </tr>
        </thead>
        <tbody>
          {goals.checks.map(
            (row: Wire<GoalCheckRow>): JSX.Element => (
              <tr key={row.goal.id}>
                <td>
                  <GoalTitle goal={row.goal} />
                </td>
                <td>
                  <GoalStatus goal={row.goal} check={row.baseline} />
                </td>
                {anyFeature && <td>{row.withFeatures === null ? "—" : <GoalStatus goal={row.goal} check={row.withFeatures} />}</td>}
              </tr>
            ),
          )}
        </tbody>
      </table>
      <div className="stack-tight">
        <h3>{t("companyGoals.productsTitle")}</h3>
        <p className="small muted">{t("companyGoals.productsSub")}</p>
        <AlignmentTable goals={inForce} rows={goals.products} kind="product" navigate={props.navigate} />
      </div>
      <div className="stack-tight">
        <h3>{t("companyGoals.featuresTitle")}</h3>
        <p className="small muted">{t("companyGoals.featuresSub")}</p>
        {goals.features.length === 0 ? (
          <p className="small muted">{t("companyGoals.noFeatures")}</p>
        ) : (
          <AlignmentTable goals={inForce} rows={goals.features} kind="feature" navigate={props.navigate} />
        )}
      </div>
    </section>
  );
}
