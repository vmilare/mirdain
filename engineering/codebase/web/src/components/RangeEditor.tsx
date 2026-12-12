import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { Lever, LeverUnit } from "../../../src/domain/levers.ts";
import { decimalFromString } from "../../../src/model/decimal.ts";
import type { Decimal } from "../../../src/model/decimal.ts";
import { setRange } from "../api.ts";
import { formatLever } from "../lever-format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// The PM's own range for a key metric, right on the value drivers screen
// (founder, 2026-12-02): mostly for metrics with no source yet. The PM types
// the low and high ends as they read them (98.5 for 98.5%), and says where
// the range comes from. The server checks it holds today's value and keeps
// it, signed, beside the earlier ones.

export interface RangeEditorProps {
  featureId: string;
  lever: Wire<Lever>;
  // Called once the range is saved: the charts and the list redraw.
  onSaved: () => void;
}

export function RangeEditor(props: RangeEditorProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const lever: Wire<Lever> = props.lever;
  const [open, setOpen]: State<boolean> = useState<boolean>(false);
  const [low, setLow]: State<string> = useState<string>(toTyped(lever.range.low, lever.unit));
  const [high, setHigh]: State<string> = useState<string>(toTyped(lever.range.high, lever.unit));
  const [why, setWhy]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const [busy, setBusy]: State<boolean> = useState<boolean>(false);
  if (!canEdit) {
    return null;
  }
  if (!open) {
    return (
      <button type="button" className="link-button small" onClick={(): void => setOpen(true)}>
        {t("levers.range.edit")}
      </button>
    );
  }

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const lowValue: string | null = fromTyped(low, lever.unit);
    const highValue: string | null = fromTyped(high, lever.unit);
    if (lowValue === null || highValue === null) {
      setError(t("levers.range.notNumber"));
      return;
    }
    setBusy(true);
    try {
      await setRange(props.featureId, lever.id, lowValue, highValue, why);
      setError("");
      setWhy("");
      setOpen(false);
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
    setBusy(false);
  }

  const suffix: string = isRate(lever.unit) ? "%" : "";
  return (
    <form className="form range-editor" onSubmit={(event: FormEvent<HTMLFormElement>): void => void save(event)}>
      <p className="small muted">{t("levers.range.help", { today: formatLever(lever.value, lever.id, language) })}</p>
      <div className="row">
        <label>
          {t("levers.column.low")}
          <span className="with-suffix">
            <input inputMode="decimal" value={low} onChange={(event: ChangeEvent<HTMLInputElement>): void => setLow(event.target.value)} />
            {suffix}
          </span>
        </label>
        <label>
          {t("levers.column.high")}
          <span className="with-suffix">
            <input inputMode="decimal" value={high} onChange={(event: ChangeEvent<HTMLInputElement>): void => setHigh(event.target.value)} />
            {suffix}
          </span>
        </label>
      </div>
      <label>
        {t("levers.range.why")}
        <textarea rows={2} value={why} placeholder={t("levers.range.whyPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setWhy(event.target.value)} />
      </label>
      <div className="row">
        <button type="submit" disabled={busy || why.trim() === ""}>
          {t("levers.range.save")}
        </button>
        <button type="button" className="ghost" onClick={(): void => setOpen(false)}>
          {t("levers.range.cancel")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}

// Rates are typed as percentages; everything else as it's stored.
export function isRate(unit: LeverUnit): boolean {
  return unit === "fraction" || unit === "fraction-per-month";
}

const HUNDRED: Decimal = decimalFromString("100");

// From the model's units to what the PM types: 0.985 becomes 98.5.
export function toTyped(value: string, unit: LeverUnit): string {
  const number: Decimal = decimalFromString(value);
  return isRate(unit) ? number.times(HUNDRED).toString() : number.toString();
}

// Back to the model's units, or null when it isn't a number. A comma works
// as the decimal mark too, as Brazilians write it.
export function fromTyped(text: string, unit: LeverUnit): string | null {
  const cleaned: string = text.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const number: Decimal = decimalFromString(cleaned);
  return isRate(unit) ? number.dividedBy(HUNDRED).toString() : number.toString();
}
