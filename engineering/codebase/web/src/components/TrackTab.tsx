import { useState } from "react";
import type { ChangeEvent, FormEvent, JSX } from "react";
import type { ActualEntry, Variance } from "../../../src/model/actuals.ts";
import type { PnlLine } from "../../../src/model/retention-case.ts";
import { PNL_LINES } from "../../../src/model/retention-case.ts";
import { SCENARIO_NAMES } from "../../../src/model/scenarios.ts";
import type { ScenarioName } from "../../../src/model/scenarios.ts";
import type { CaseView } from "../../../src/service/case-service.ts";
import type { StoredFrozenVersion } from "../../../src/storage/versions.ts";
import { excelUrl, fetchComparison, fetchVersions, freezeVersion, importActualsFile, saveActuals } from "../api.ts";
import type { ImportResult } from "../api.ts";
import { formatCount, formatDate, formatMoney, formatPercent } from "../format.ts";
import type { Language } from "../i18n.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError, TextField } from "./AssumptionForm.tsx";
import { ExcelImport } from "./ExcelImport.tsx";

export interface TrackTabProps {
  initiativeId: string;
  view: Wire<CaseView>;
  userName: string;
  refreshKey: number;
  onChanged: () => void;
}

const CUSTOMER_LINES: PnlLine[] = ["customersWithout", "customersWith", "featureUsers", "incrementalCustomers"];

// F4 and F5: freeze the approved projection, then compare monthly actuals
// with it ("orçado x realizado"). Never with the live, editable case.
export function TrackTab(props: TrackTabProps): JSX.Element {
  const { t, language }: Text = useText();
  const versions: Loaded<Wire<StoredFrozenVersion[]>> = useLoader(
    (): Promise<Wire<StoredFrozenVersion[]>> => fetchVersions(props.initiativeId),
    `${props.initiativeId}:${props.refreshKey}`,
  );
  const [chosenId, setChosenId]: State<number | null> = useState<number | null>(null);

  const list: Wire<StoredFrozenVersion[]> = versions.data ?? [];
  const latest: Wire<StoredFrozenVersion> | undefined = list[list.length - 1];
  const versionId: number | null = chosenId ?? latest?.id ?? null;

  return (
    <div>
      <FreezeForm initiativeId={props.initiativeId} canFreeze={props.view.missing.length === 0} onFrozen={props.onChanged} />

      <h2>{t("track.versions")}</h2>
      {list.length === 0 && <p className="muted">{t("track.noVersions")}</p>}
      {list.length > 0 && (
        <label className="field-inline">
          {t("track.compareWith")}
          <select
            value={versionId ?? ""}
            onChange={(event: ChangeEvent<HTMLSelectElement>): void => setChosenId(Number(event.target.value))}
          >
            {list.map(
              (version: Wire<StoredFrozenVersion>): JSX.Element => (
                <option key={version.id} value={version.id}>
                  {t("track.versionLine", {
                    label: version.projection.label,
                    scenario: t(`scenario.${version.projection.scenario}`),
                    date: formatDate(version.projection.frozenOn, language),
                  })}
                </option>
              ),
            )}
          </select>
        </label>
      )}

      {versionId !== null && (
        <>
          <h2>{t("track.actualsTitle")}</h2>
          <ExcelImport
            templateUrl={excelUrl(props.initiativeId, "actuals-template", language)}
            userName={props.userName}
            upload={(file: File): Promise<ImportResult> => importActualsFile(props.initiativeId, file)}
            onImported={props.onChanged}
          />
          <ActualForm
            initiativeId={props.initiativeId}
            horizon={props.view.initiative.horizonMonths}
            userName={props.userName}
            onSaved={props.onChanged}
          />
          <h2>{t("track.comparisonTitle")}</h2>
          <Comparison versionId={versionId} refreshKey={props.refreshKey} language={language} />
        </>
      )}
    </div>
  );
}

interface FreezeFormProps {
  initiativeId: string;
  canFreeze: boolean;
  onFrozen: () => void;
}

function FreezeForm(props: FreezeFormProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [label, setLabel]: State<string> = useState<string>("");
  const [scenario, setScenario]: State<ScenarioName> = useState<ScenarioName>("base");
  const [error, setError]: State<string | null> = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      await freezeVersion(props.initiativeId, { label: label, scenario: scenario });
      setLabel("");
      setError(null);
      props.onFrozen();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function changeScenario(event: ChangeEvent<HTMLSelectElement>): void {
    const chosen: ScenarioName | undefined = SCENARIO_NAMES.find((name: ScenarioName): boolean => name === event.target.value);
    setScenario(chosen ?? "base");
  }

  // Finance only reads: no form to offer.
  if (!canEdit) {
    return null;
  }
  return (
    <form className="card form-card" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <h3>{t("track.freezeTitle")}</h3>
      <p className="muted small">{t("track.freezeHint")}</p>
      <div className="row">
        <label>
          {t("track.label")}
          <input value={label} placeholder={t("track.labelPlaceholder")} onChange={(event: ChangeEvent<HTMLInputElement>): void => setLabel(event.target.value)} />
        </label>
        <label>
          {t("pnl.scenario")}
          <select value={scenario} onChange={changeScenario}>
            {SCENARIO_NAMES.map(
              (name: ScenarioName): JSX.Element => (
                <option key={name} value={name}>
                  {t(`scenario.${name}`)}
                </option>
              ),
            )}
          </select>
        </label>
        <button type="submit" className="primary" disabled={!props.canFreeze}>
          {t("track.freeze")}
        </button>
      </div>
      {error !== null && <p className="error small">{error}</p>}
    </form>
  );
}

interface ActualFormProps {
  initiativeId: string;
  horizon: number;
  userName: string;
  onSaved: () => void;
}

function ActualForm(props: ActualFormProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [month, setMonth]: State<string> = useState<string>("1");
  const [line, setLine]: State<PnlLine> = useState<PnlLine>("featureUsers");
  const [value, setValue]: State<string> = useState<string>("");
  const [message, setMessage]: State<string | null> = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (props.userName === "") {
      setMessage(t("app.needName"));
      return;
    }
    const entry: Wire<ActualEntry> = { month: Number(month), line: line, value: value.trim() };
    try {
      await saveActuals(props.initiativeId, { entries: [entry] });
      setValue("");
      setMessage(t("track.saved"));
      props.onSaved();
    } catch (caught: unknown) {
      setMessage(describeError(caught));
    }
  }

  function changeLine(event: ChangeEvent<HTMLSelectElement>): void {
    const chosen: PnlLine | undefined = PNL_LINES.find((item: PnlLine): boolean => item === event.target.value);
    setLine(chosen ?? "featureUsers");
  }

  // Finance only reads: no form to offer.
  if (!canEdit) {
    return null;
  }
  return (
    <form className="row form-row" onSubmit={(event: FormEvent<HTMLFormElement>): void => void submit(event)}>
      <label>
        {t("track.month")}
        <input type="number" min={1} max={props.horizon} value={month} onChange={(event: ChangeEvent<HTMLInputElement>): void => setMonth(event.target.value)} />
      </label>
      <label>
        {t("track.line")}
        <select value={line} onChange={changeLine}>
          {PNL_LINES.map(
            (item: PnlLine): JSX.Element => (
              <option key={item} value={item}>
                {t(`pnl.lines.${item}`)}
              </option>
            ),
          )}
        </select>
      </label>
      <TextField label={t("track.value")} value={value} onChange={setValue} />
      <button type="submit" className="primary">
        {t("track.save")}
      </button>
      {message !== null && <span className="small muted">{message}</span>}
    </form>
  );
}

interface ComparisonProps {
  versionId: number;
  refreshKey: number;
  language: Language;
}

function Comparison(props: ComparisonProps): JSX.Element {
  const { t }: Text = useText();
  const comparison: Loaded<Wire<Variance[]>> = useLoader(
    (): Promise<Wire<Variance[]>> => fetchComparison(props.versionId),
    `${props.versionId}:${props.refreshKey}`,
  );

  if (comparison.error !== null) {
    return <p className="error">{t("app.error", { message: comparison.error })}</p>;
  }
  if (comparison.data === null) {
    return <p>{t("app.loading")}</p>;
  }
  if (comparison.data.length === 0) {
    return <p className="muted">{t("track.noActuals")}</p>;
  }

  function amount(line: PnlLine, text: string): string {
    return CUSTOMER_LINES.includes(line) ? formatCount(text, props.language, 0) : formatMoney(text, props.language, 0);
  }

  return (
    <div className="table-scroll">
      <table className="pnl">
        <thead>
          <tr>
            <th className="sticky">{t("track.month")}</th>
            <th>{t("track.line")}</th>
            <th>{t("track.projected")}</th>
            <th>{t("track.actual")}</th>
            <th>{t("track.difference")}</th>
            <th>{t("track.share")}</th>
          </tr>
        </thead>
        <tbody>
          {comparison.data.map(
            (variance: Wire<Variance>): JSX.Element => (
              <tr key={`${variance.month}-${variance.line}`}>
                <th className="sticky">{variance.month}</th>
                <td>{t(`pnl.lines.${variance.line}`)}</td>
                <td>{amount(variance.line, variance.projected)}</td>
                <td>{amount(variance.line, variance.actual)}</td>
                <td>{amount(variance.line, variance.difference)}</td>
                <td>{variance.differenceShare === null ? "—" : formatPercent(variance.differenceShare, props.language)}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
