import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { CompanyBar } from "../../../src/domain/bar.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import { fetchCompanyBar, setCompanyBar } from "../api.ts";
import { formatDate } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { ValuationSettings } from "./ValuationSettings.tsx";

// Company › Goals. For now, the bar (PRD 03, R10): the payback every
// feature's case is judged against. The Head of Product enters it, as the
// goal Finance set; everyone sees it. The strategic goals of PRD 02 will
// join this page.

export interface CompanyGoalsProps {
  user: Wire<User>;
}

export function CompanyGoals(props: CompanyGoalsProps): JSX.Element {
  const { t, language }: Text = useText();
  const loaded: Loaded<Wire<CompanyBar | null>> = useLoader((): Promise<Wire<CompanyBar | null>> => fetchCompanyBar(), "company-bar");
  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  const bar: Wire<CompanyBar> | null = loaded.data;

  return (
    <div className="page stack">
      <div className="page-head">
        <h1>{t("goals.title")}</h1>
      </div>
      <section className="panel stack-tight">
        <div>
          <h2>{t("goals.barTitle")}</h2>
          <p className="small muted">{t("goals.barSub")}</p>
        </div>
        <p>
          {bar === null
            ? t("goals.none")
            : t("goals.current", { months: bar.paybackMonths, name: bar.setBy, date: formatDate(bar.setOn, language) })}
        </p>
        <p className="small muted">{t("goals.countsFrom")}</p>
        {props.user.role === "head-of-product" ? <SetBarForm onSaved={loaded.reload} /> : <p className="small muted">{t("goals.financeOnly")}</p>}
      </section>
      <ValuationSettings user={props.user} />
    </div>
  );
}

interface SetBarFormProps {
  onSaved: () => void;
}

function SetBarForm(props: SetBarFormProps): JSX.Element {
  const { t }: Text = useText();
  const [months, setMonths]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await setCompanyBar(Number(months));
      setMonths("");
      setError("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <form className="form-row-inline" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <label className="field">
        <span>{t("goals.months")}</span>
        <input
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={months}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setMonths(event.target.value)}
        />
      </label>
      <button className="primary" type="submit" disabled={months === ""}>
        {t("goals.set")}
      </button>
      {error !== "" && <p className="error small">{error}</p>}
    </form>
  );
}
