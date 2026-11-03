import type { JSX } from "react";
import type { AssumptionKey } from "../../../src/domain/assumption.ts";
import { RETENTION_ASSUMPTION_KEYS, RETENTION_TEMPLATE } from "../../../src/ledger/retention-template.ts";
import type { AssumptionView, CaseView } from "../../../src/service/case-service.ts";
import { excelUrl, importAssumptionsFile } from "../api.ts";
import type { ImportResult } from "../api.ts";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { ExcelImport } from "./ExcelImport.tsx";
import { AssumptionCard } from "./AssumptionCard.tsx";
import { MissingAssumptionCard } from "./MissingAssumptionCard.tsx";

export interface AssumptionsTabProps {
  initiativeId: string;
  view: Wire<CaseView>;
  userName: string;
  onChanged: () => void;
}

// Every assumption of the template, in the template's order: filled ones as
// cards, missing ones as "to fill in".
export function AssumptionsTab(props: AssumptionsTabProps): JSX.Element {
  const { language }: Text = useText();
  return (
    <div>
      <ExcelImport
        templateUrl={excelUrl(props.initiativeId, "assumptions-template", language)}
        userName={props.userName}
        upload={(file: File): Promise<ImportResult> => importAssumptionsFile(props.initiativeId, file, props.userName)}
        onImported={props.onChanged}
      />
      <div className="card-grid">
        {RETENTION_ASSUMPTION_KEYS.map((key: AssumptionKey): JSX.Element => {
          const found: Wire<AssumptionView> | undefined = props.view.assumptions.find(
            (item: Wire<AssumptionView>): boolean => item.assumption.key === key,
          );
          if (found === undefined) {
            return (
              <MissingAssumptionCard
                key={key}
                initiativeId={props.initiativeId}
                assumptionKey={key}
                unit={RETENTION_TEMPLATE[key].unit}
                userName={props.userName}
                onChanged={props.onChanged}
              />
            );
          }
          return (
            <AssumptionCard
              key={key}
              initiativeId={props.initiativeId}
              view={found}
              userName={props.userName}
              onChanged={props.onChanged}
            />
          );
        })}
      </div>
    </div>
  );
}
