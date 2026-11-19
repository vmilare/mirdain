import { useState } from "react";
import type { JSX } from "react";
import type { AssumptionKey, Unit } from "../../../src/domain/assumption.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import { AssumptionForm } from "./AssumptionForm.tsx";

export interface MissingAssumptionCardProps {
  initiativeId: string;
  assumptionKey: AssumptionKey;
  unit: Unit;
  userName: string;
  onChanged: () => void;
}

// An assumption the template needs but the case doesn't have yet.
export function MissingAssumptionCard(props: MissingAssumptionCardProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [editing, setEditing]: State<boolean> = useState<boolean>(false);

  function saved(): void {
    setEditing(false);
    props.onChanged();
  }

  return (
    <article className="card missing">
      <h3>{t(`assumption.label.${props.assumptionKey}`)}</h3>
      <p className="value muted">—</p>
      {canEdit && !editing && (
        <div className="actions">
          <button onClick={(): void => setEditing(true)}>{t("assumption.edit")}</button>
        </div>
      )}
      {editing && (
        <AssumptionForm
          initiativeId={props.initiativeId}
          assumptionKey={props.assumptionKey}
          initial={null}
          userName={props.userName}
          onSaved={saved}
          onCancel={(): void => setEditing(false)}
        />
      )}
    </article>
  );
}
