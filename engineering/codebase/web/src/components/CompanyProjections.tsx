import { useState } from "react";
import type { JSX } from "react";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureSelection } from "../../../src/service/company-financials-service.ts";
import { loadSelections, saveSelections } from "../feature-selection.ts";
import type { Route } from "../router.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { ProFormaPanel } from "./CompanyProForma.tsx";
import { RunwayPanel } from "./CompanyRunway.tsx";
import { ValuationPanel } from "./CompanyValuation.tsx";

// Company › Company projections (founder, 2026-12-03): everything that looks
// forward from the statements Finance signed, in one place. The pro forma
// statements, cash burn and runway, and the company's value on the pro
// forma. Which features are switched on is chosen once here and shared by
// the panels (and kept in the browser).

export type ProjectionPanel = "pro-forma" | "runway" | "valuation";

const PANELS: ProjectionPanel[] = ["pro-forma", "runway", "valuation"];

export interface CompanyProjectionsProps {
  companyName: string | null;
  user: Wire<User>;
  navigate: (route: Route) => void;
}

export function CompanyProjections(props: CompanyProjectionsProps): JSX.Element {
  const { t }: Text = useText();
  const [panel, setPanel]: State<ProjectionPanel> = useState<ProjectionPanel>("pro-forma");
  const [selections, setSelections]: State<FeatureSelection[]> = useState<FeatureSelection[]>(loadSelections());

  function choose(next: FeatureSelection[]): void {
    saveSelections(next);
    setSelections(next);
  }

  return (
    <div className="page stack">
      <div className="page-head">
        <div>
          <p className="crumbs">{props.companyName ?? t("company.title")}</p>
          <h1>{t("nav.section.company.projections")}</h1>
          <p className="muted">{t("projections.sub")}</p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {PANELS.map(
          (name: ProjectionPanel): JSX.Element => (
            <button key={name} type="button" role="tab" aria-selected={panel === name} className={panel === name ? "tab active" : "tab"} onClick={(): void => setPanel(name)}>
              {t(`projections.panels.${name}`)}
            </button>
          ),
        )}
      </div>
      {panel === "pro-forma" && <ProFormaPanel selections={selections} onSelectionsChange={choose} navigate={props.navigate} />}
      {panel === "runway" && <RunwayPanel navigate={props.navigate} onOpenProForma={(): void => setPanel("pro-forma")} />}
      {panel === "valuation" && <ValuationPanel selections={selections} onSelectionsChange={choose} navigate={props.navigate} user={props.user} />}
    </div>
  );
}
