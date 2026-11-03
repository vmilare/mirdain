import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { AssumptionKey, EvidenceType } from "../../../src/domain/assumption.ts";
import { saveEvidence } from "../api.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import { describeError, TextField } from "./AssumptionForm.tsx";

export interface EvidenceFormProps {
  initiativeId: string;
  assumptionKey: AssumptionKey;
  userName: string;
  onSaved: () => void;
  onCancel: () => void;
}

// From weakest to strongest, as in F7.
const EVIDENCE_TYPES: EvidenceType[] = [
  "guess",
  "benchmark",
  "expert",
  "market-research",
  "interviews",
  "customer-behavior",
  "historical-data",
];

// F7: what supports this value. The suggested confidence updates from it.
export function EvidenceForm(props: EvidenceFormProps): JSX.Element {
  const { t }: Text = useText();
  const [type, setType]: State<EvidenceType> = useState<EvidenceType>("guess");
  const [description, setDescription]: State<string> = useState<string>("");
  const [reference, setReference]: State<string> = useState<string>("");
  const [error, setError]: State<string | null> = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (props.userName === "") {
      setError(t("app.needName"));
      return;
    }
    try {
      await saveEvidence(props.initiativeId, props.assumptionKey, {
        type: type,
        description: description,
        reference: reference,
        addedBy: props.userName,
      });
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function changeType(event: ChangeEvent<HTMLSelectElement>): void {
    const chosen: EvidenceType | undefined = EVIDENCE_TYPES.find((item: EvidenceType): boolean => item === event.target.value);
    setType(chosen ?? "guess");
  }

  return (
    <form className="form" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <label>
        {t("assumption.evidenceType")}
        <select value={type} onChange={changeType}>
          {EVIDENCE_TYPES.map(
            (item: EvidenceType): JSX.Element => (
              <option key={item} value={item}>
                {t(`evidenceType.${item}`)}
              </option>
            ),
          )}
        </select>
      </label>
      <TextField label={t("assumption.description")} value={description} onChange={setDescription} />
      <TextField label={t("assumption.reference")} value={reference} onChange={setReference} />
      {error !== null && <p className="error small">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">
          {t("assumption.save")}
        </button>
        <button type="button" onClick={props.onCancel}>
          {t("assumption.cancel")}
        </button>
      </div>
    </form>
  );
}
