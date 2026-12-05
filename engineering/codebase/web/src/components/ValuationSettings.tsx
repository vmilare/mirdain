import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { User } from "../../../src/domain/portfolio.ts";
import { decimalFromInteger, decimalFromString } from "../../../src/model/decimal.ts";
import type { ValuationHistory } from "../../../src/service/valuation-service.ts";
import { fetchValuation, setValuation } from "../api.ts";
import { formatDate, formatPercent } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// Company › Valuation: the two settings every case, and the company itself,
// is valued with (PRD 05, R9; decision log 2026-11-20). The Head of Product
// enters them with a source; everyone sees them.

export interface ValuationSettingsProps {
  user: Wire<User>;
  // Called after a save, so the page can recompute the values.
  onSaved: () => void;
}

export function ValuationSettings(props: ValuationSettingsProps): JSX.Element {
  const { t, language }: Text = useText();
  const loaded: Loaded<Wire<ValuationHistory>> = useLoader((): Promise<Wire<ValuationHistory>> => fetchValuation(), "company-valuation");
  const current: Wire<ValuationHistory>["current"] = loaded.data?.current ?? null;
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("ideation.valuation.title")}</h2>
        <p className="small muted">{t("ideation.valuation.sub")}</p>
      </div>
      <p>
        {current === null
          ? t("ideation.valuation.none")
          : t("ideation.valuation.current", {
              rate: formatPercent(current.annualDiscountRate, language),
              multiple: current.evSalesMultiple,
              name: current.setBy,
              date: formatDate(current.setOn, language),
              source: current.source,
            })}
      </p>
      {props.user.role === "head-of-product" ? <ValuationForm onSaved={(): void => saved(loaded.reload, props.onSaved)} /> : <p className="small muted">{t("ideation.valuation.onlyHead")}</p>}
    </section>
  );
}

function saved(reload: () => void, onSaved: () => void): void {
  reload();
  onSaved();
}

interface ValuationFormProps {
  onSaved: () => void;
}

function ValuationForm(props: ValuationFormProps): JSX.Element {
  const { t }: Text = useText();
  const [percent, setPercent]: State<string> = useState<string>("");
  const [multiple, setMultiple]: State<string> = useState<string>("");
  const [source, setSource]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  // The form takes "20" for 20% a year; the model takes 0.2. The division
  // is a Decimal's, so no floating-point rounding creeps in.
  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      const rate: string = decimalFromString(percent).dividedBy(decimalFromInteger(100)).toString();
      await setValuation({ annualDiscountRate: rate, evSalesMultiple: multiple, source: source });
      setError("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <form className="stack-tight" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <div className="form-row-inline">
        <label className="field">
          <span>{t("ideation.valuation.rate")}</span>
          <input inputMode="decimal" value={percent} onChange={(event: ChangeEvent<HTMLInputElement>): void => setPercent(event.target.value)} />
        </label>
        <label className="field">
          <span>{t("ideation.valuation.multiple")}</span>
          <input inputMode="decimal" value={multiple} onChange={(event: ChangeEvent<HTMLInputElement>): void => setMultiple(event.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>{t("ideation.valuation.source")}</span>
        <input value={source} placeholder={t("ideation.valuation.sourcePlaceholder")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setSource(event.target.value)} />
      </label>
      <div>
        <button className="primary" type="submit" disabled={percent === "" || multiple === "" || source.trim() === ""}>
          {t("ideation.valuation.save")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}
