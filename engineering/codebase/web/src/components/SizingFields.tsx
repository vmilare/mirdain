import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { Confidence, ScenarioValues } from "../../../src/domain/assumption.ts";
import type { Factor, FactorUnit, Frame, SizingTarget } from "../../../src/domain/sizing.ts";
import type { FactorView } from "../../../src/service/sizing-service.ts";
import { saveFactorValues } from "../api.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import { formatFactor, fromTyped, isPercent, toTyped } from "../sizing-format.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// The pieces value sizing's panels share (PRD 05, section R): one factor's
// three values with what they rest on, the frame editor, and the band
// strip.

// ---------- One factor's values ----------

export interface CitableCard {
  id: number;
  title: string;
}

export interface FactorRowProps {
  featureId: string;
  target: SizingTarget;
  view: Wire<FactorView>;
  // Values from the analyst's draft, not yet kept: shown in the suggested
  // look, open to change; the draft's banner keeps them.
  drafted: boolean;
  // Evidence cards the PM adopted that these values can rest on.
  citable: CitableCard[];
  // Values typed but not kept, for the live result (model units), or null
  // to stop exploring.
  onExplore: (values: Wire<ScenarioValues> | null) => void;
  onSaved: () => void;
}

type Field = "pessimistic" | "base" | "optimistic";
const FIELDS: Field[] = ["pessimistic", "base", "optimistic"];

export function FactorRow(props: FactorRowProps): JSX.Element {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const factor: Wire<Factor> = props.view.factor;
  const current: Wire<FactorView>["current"] = props.view.current;
  const [editing, setEditing]: State<boolean> = useState<boolean>(false);
  const drafted: boolean = props.drafted;
  const [typed, setTyped]: State<Record<Field, string>> = useState<Record<Field, string>>(typedFrom(current?.values ?? null, factor.unit));
  const [confidence, setConfidence]: State<Confidence> = useState<Confidence>(current?.confidence ?? "low");
  const [reason, setReason]: State<string> = useState<string>(justificationOf(current?.reason ?? ""));
  const [showingWhy, setShowingWhy]: State<boolean> = useState<boolean>(false);
  // Values from the analyst's draft cite the goal's evidence, shown once on
  // the goal; only the PM's own values list theirs here.
  const ownCites: number[] = current === null || fromDraft(current.reason) ? [] : current.cites;
  const hasWhy: boolean = current !== null && (justificationOf(current.reason) !== "" || ownCites.length > 0);
  const [cites, setCites]: State<number[]> = useState<number[]>(current?.cites ?? []);
  const [error, setError]: State<string> = useState<string>("");

  function change(field: Field, text: string): void {
    const next: Record<Field, string> = { pessimistic: typed.pessimistic, base: typed.base, optimistic: typed.optimistic };
    next[field] = text;
    setTyped(next);
    props.onExplore(modelValues(next, factor.unit));
  }

  function toggleCite(id: number): void {
    if (cites.includes(id)) {
      setCites(cites.filter((item: number): boolean => item !== id));
    } else {
      setCites(cites.concat([id]));
    }
  }

  async function save(): Promise<void> {
    const values: Wire<ScenarioValues> | null = modelValues(typed, factor.unit);
    if (values === null) {
      setError(t("sizing.factor.notNumbers"));
      return;
    }
    try {
      await saveFactorValues(props.featureId, props.target, factor.id, values, confidence, reason, cites);
      setError("");
      setReason("");
      setEditing(false);
      props.onExplore(null);
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function cancel(): void {
    setTyped(typedFrom(current?.values ?? null, factor.unit));
    setEditing(false);
    setError("");
    props.onExplore(null);
  }

  return (
    <div className="factor-row stack-tight">
      <div className="factor-head">
        <div>
          <strong>{factorName(factor, t)}</strong> <span className="small muted">{t(`sizing.unit.${factor.unit}`)}</span>
          {factor.why !== "" && factor.why !== "default" && <p className="small muted">{factor.why}</p>}
        </div>
        {current !== null ? (
          <p className={`num factor-values${drafted ? " is-draft" : ""}`}>
            {FIELDS.map((field: Field): string => formatFactor(current.values[field], factor.unit, language)).join(" / ")}
            {hasWhy && (
            <button
              type="button"
              className="why-button"
              aria-expanded={showingWhy}
              aria-label={t("sizing.factor.whyLabel", { factor: factorName(factor, t) })}
              title={t("sizing.factor.whyLabel", { factor: factorName(factor, t) })}
              onClick={(): void => setShowingWhy(!showingWhy)}
            >
              ?
            </button>
            )}
          </p>
        ) : (
          <p className="small warning">{t("sizing.factor.noValues")}</p>
        )}
      </div>
      {current !== null && hasWhy && showingWhy && (
        <div className={`why-box small${drafted ? " is-draft" : ""}`}>
          {justificationOf(current.reason) !== "" && <p>{justificationOf(current.reason)}</p>}
          {ownCites.length > 0 && <p className="muted">{t("sizing.factor.cites", { cards: citedTitles(ownCites, props.citable) })}</p>}
          {!drafted && (
            <p className="muted">
              {t(current.source === "AI suggestion" ? "sizing.factor.ownerAnalyst" : "sizing.factor.owner", { name: current.owner, date: formatDate(current.changedOn, language) })}
            </p>
          )}
          {!drafted && canEdit && !editing && (
            <button type="button" className="link-button small" onClick={(): void => setEditing(true)}>
              {t("sizing.factor.changeWhy")}
            </button>
          )}
        </div>
      )}
      {current !== null && drafted && <p className="small suggested-note">{t("sizing.draft.factorHint")}</p>}
      {current !== null && !drafted && !hasWhy && !fromDraft(current.reason) && (
        <p className="small muted">{t("sizing.factor.owner", { name: current.owner, date: formatDate(current.changedOn, language) })}</p>
      )}
      {canEdit && drafted && (
        <div className="adapt-fields">
          {FIELDS.map(
            (field: Field): JSX.Element => (
              <label key={field} className="field">
                <span>{t(`scenario.${field}`)}</span>
                <span className="with-suffix">
                  <input inputMode="decimal" value={typed[field]} onChange={(event: ChangeEvent<HTMLInputElement>): void => change(field, event.target.value)} />
                  {isPercent(factor.unit) ? "%" : ""}
                </span>
              </label>
            ),
          )}
        </div>
      )}
      {canEdit && !drafted && !editing && (
        <button type="button" className="link-button small" onClick={(): void => setEditing(true)}>
          {current === null ? t("sizing.factor.set") : t("sizing.factor.change")}
        </button>
      )}
      {editing && !drafted && (
        <div className="form factor-form stack-tight">
          <div className="adapt-fields">
            {FIELDS.map(
              (field: Field): JSX.Element => (
                <label key={field} className="field">
                  <span>{t(`scenario.${field}`)}</span>
                  <span className="with-suffix">
                    <input inputMode="decimal" value={typed[field]} onChange={(event: ChangeEvent<HTMLInputElement>): void => change(field, event.target.value)} />
                    {isPercent(factor.unit) ? "%" : ""}
                  </span>
                </label>
              ),
            )}
            <label className="field">
              <span>{t("sizing.factor.confidence")}</span>
              <select value={confidence} onChange={(event: ChangeEvent<HTMLSelectElement>): void => setConfidence(confidenceOf(event.target.value))}>
                <option value="low">{t("confidence.low")}</option>
                <option value="medium">{t("confidence.medium")}</option>
                <option value="high">{t("confidence.high")}</option>
              </select>
            </label>
          </div>
          <p className="small muted">{t(isPercent(factor.unit) ? "sizing.factor.hintPercent" : "sizing.factor.hint")}</p>
          {props.citable.length > 0 && (
            <fieldset className="cites">
              <legend className="small">{t("sizing.factor.restsOn")}</legend>
              {props.citable.map(
                (card: CitableCard): JSX.Element => (
                  <label key={card.id} className="small check">
                    <input type="checkbox" checked={cites.includes(card.id)} onChange={(): void => toggleCite(card.id)} /> {card.title}
                  </label>
                ),
              )}
            </fieldset>
          )}
          <label>
            {t("sizing.factor.reason")}
            <textarea rows={2} value={reason} placeholder={t("sizing.factor.reasonPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setReason(event.target.value)} />
          </label>
          <div className="row">
            <button type="button" className="primary" onClick={(): void => void save()}>
              {t("sizing.factor.keep")}
            </button>
            <button type="button" className="ghost" onClick={cancel}>
              {t("sizing.cancel")}
            </button>
          </div>
          {error !== "" && <p className="error small">{error}</p>}
        </div>
      )}
    </div>
  );
}

// The default frame's names are the app's ("reach", "effect"); a frame
// someone wrote carries its own.
export function factorName(factor: Wire<Factor>, t: Text["t"]): string {
  if (factor.why === "default" && (factor.id === "reach" || factor.id === "effect")) {
    return t(`sizing.factor.default.${factor.id}`);
  }
  return factor.name;
}

// The justification behind a value's "?": its reason without the "from the
// draft" label; empty for values kept before per-factor reasons existed
// (their reason was the draft's whole reasoning, shown once on the goal).
export function justificationOf(reason: string): string {
  for (const label of ["From the analyst's draft: ", "Adapted from the analyst's draft: "]) {
    if (reason.startsWith(label)) {
      return reason.slice(label.length);
    }
  }
  if (fromDraft(reason)) {
    return "";
  }
  return reason;
}

// Values kept from the analyst's draft (including those kept before
// 2026-12-02, whose reason carried the draft's whole reasoning): the
// reasoning shows once, on the goal.
export function fromDraft(reason: string): boolean {
  return reason.startsWith("The analyst's draft") || reason.startsWith("From the analyst's draft") || reason.startsWith("Adapted from the analyst's draft");
}

function citedTitles(ids: number[], citable: CitableCard[]): string {
  const titles: string[] = [];
  for (const id of ids) {
    const card: CitableCard | undefined = citable.find((item: CitableCard): boolean => item.id === id);
    titles.push(card === undefined ? `#${id}` : card.title);
  }
  return titles.join("; ");
}

function typedFrom(values: Wire<ScenarioValues> | null, unit: FactorUnit): Record<Field, string> {
  if (values === null) {
    return { pessimistic: "", base: "", optimistic: "" };
  }
  return { pessimistic: toTyped(values.pessimistic, unit), base: toTyped(values.base, unit), optimistic: toTyped(values.optimistic, unit) };
}

function modelValues(typed: Record<Field, string>, unit: FactorUnit): Wire<ScenarioValues> | null {
  const pessimistic: string | null = fromTyped(typed.pessimistic, unit);
  const base: string | null = fromTyped(typed.base, unit);
  const optimistic: string | null = fromTyped(typed.optimistic, unit);
  if (pessimistic === null || base === null || optimistic === null) {
    return null;
  }
  return { pessimistic: pessimistic, base: base, optimistic: optimistic };
}

function confidenceOf(text: string): Confidence {
  if (text === "high" || text === "medium") {
    return text;
  }
  return "low";
}

// ---------- The frame editor ----------

export interface FrameEditorProps {
  frame: Wire<Frame>;
  // The unit the frame must end in: the driver's, or BRL for a cost.
  resultUnit: FactorUnit;
  onChange: (frame: Wire<Frame>) => void;
}

const UNITS: FactorUnit[] = ["share", "count", "brl", "rate", "customers"];

// Factors multiplied, one per row: name, unit, why. The server checks the
// units end in the result's unit, and says what's wrong when they don't.
export function FrameEditor(props: FrameEditorProps): JSX.Element {
  const { t }: Text = useText();
  const factors: Wire<Factor>[] = props.frame.factors;

  function update(index: number, field: "name" | "unit" | "why", value: string): void {
    const next: Wire<Factor>[] = [];
    for (let position: number = 0; position < factors.length; position++) {
      const factor: Wire<Factor> | undefined = factors[position];
      if (factor === undefined) {
        continue;
      }
      if (position !== index) {
        next.push(factor);
        continue;
      }
      next.push({
        id: field === "name" && factor.why === "new" ? idFrom(value, factors, position) : factor.id,
        name: field === "name" ? value : factor.name,
        unit: field === "unit" ? unitOf(value) : factor.unit,
        why: field === "why" ? value : keptWhy(factor.why),
      });
    }
    props.onChange({ factors: next });
  }

  function add(): void {
    props.onChange({ factors: factors.concat([{ id: idFrom("factor", factors, -1), name: "", unit: "share", why: "new" }]) });
  }

  function remove(index: number): void {
    props.onChange({ factors: factors.filter((_factor: Wire<Factor>, position: number): boolean => position !== index) });
  }

  return (
    <div className="frame-editor stack-tight">
      <p className="small muted">{t("sizing.frame.help", { unit: t(`sizing.unit.${props.resultUnit}`) })}</p>
      {factors.map(
        (factor: Wire<Factor>, index: number): JSX.Element => (
          <div key={`${factor.id}-${index}`} className="frame-row">
            <span className="frame-times" aria-hidden="true">
              {index === 0 ? "" : "×"}
            </span>
            <input aria-label={t("sizing.frame.name")} placeholder={t("sizing.frame.name")} value={factor.name} onChange={(event: ChangeEvent<HTMLInputElement>): void => update(index, "name", event.target.value)} />
            <select aria-label={t("sizing.frame.unit")} value={factor.unit} onChange={(event: ChangeEvent<HTMLSelectElement>): void => update(index, "unit", event.target.value)}>
              {UNITS.map(
                (unit: FactorUnit): JSX.Element => (
                  <option key={unit} value={unit}>
                    {t(`sizing.unit.${unit}`)}
                  </option>
                ),
              )}
            </select>
            <input
              aria-label={t("sizing.frame.why")}
              placeholder={t("sizing.frame.why")}
              value={factor.why === "default" || factor.why === "new" ? "" : factor.why}
              onChange={(event: ChangeEvent<HTMLInputElement>): void => update(index, "why", event.target.value)}
            />
            <button type="button" className="ghost small" onClick={(): void => remove(index)}>
              {t("sizing.frame.remove")}
            </button>
          </div>
        ),
      )}
      <button type="button" className="link-button small" onClick={add}>
        {t("sizing.frame.add")}
      </button>
    </div>
  );
}

// "default" and "new" mark the app's own factors; once edited, a factor
// carries the PM's words.
function keptWhy(why: string): string {
  if (why === "default") {
    return "";
  }
  return why;
}

// A factor's id from its name: letters and digits, unique in the frame.
// Kept once set, so a factor renamed later keeps its values.
function idFrom(name: string, factors: Wire<Factor>[], skip: number): string {
  const words: string[] = name.normalize("NFD").replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(/\s+/);
  let base: string = "";
  for (const word of words) {
    if (word !== "") {
      base += base === "" ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }
  }
  if (base === "" || !/^[a-zA-Z]/.test(base)) {
    base = `factor${base}`;
  }
  base = base.slice(0, 30);
  let id: string = base;
  let count: number = 2;
  while (factors.some((factor: Wire<Factor>, position: number): boolean => position !== skip && factor.id === id)) {
    id = `${base}${count}`;
    count += 1;
  }
  return id;
}

function unitOf(text: string): FactorUnit {
  for (const unit of UNITS) {
    if (unit === text) {
      return unit;
    }
  }
  return "share";
}

// ---------- The band strip ----------

export interface BandMark {
  label: string;
  value: string;
}

export interface BandStripProps {
  low: string;
  high: string;
  today: string;
  marks: BandMark[];
  format: (value: string) => string;
}

// The driver's band from value drivers as a strip, today on it, and where
// each scenario lands. Plain numbers only place the marks (pixels); every
// number written is the model's text, formatted.
export function BandStrip(props: BandStripProps): JSX.Element {
  const { t }: Text = useText();
  const values: number[] = [Number(props.low), Number(props.high), Number(props.today)];
  for (const mark of props.marks) {
    values.push(Number(mark.value));
  }
  let least: number = values[0] ?? 0;
  let most: number = least;
  for (const value of values) {
    least = Math.min(least, value);
    most = Math.max(most, value);
  }
  const span: number = most - least === 0 ? 1 : most - least;
  // 8% padding each side, so marks at the ends stay readable.
  function left(value: string): string {
    return `${8 + ((Number(value) - least) / span) * 84}%`;
  }
  return (
    <div className="band-strip-wrap" aria-label={t("sizing.band.aria", { low: props.format(props.low), high: props.format(props.high), today: props.format(props.today) })}>
      <div className="band-track">
        <div className="band-range" style={{ left: left(props.low), width: `calc(${left(props.high)} - ${left(props.low)})` }} />
        <div className="band-mark band-mark-today" style={{ left: left(props.today) }} title={t("sizing.band.today")} />
        {props.marks.map(
          (mark: BandMark): JSX.Element => (
            <div key={mark.label} className="band-mark band-mark-scenario" style={{ left: left(mark.value) }} title={`${mark.label}: ${props.format(mark.value)}`}>
              <span className="band-mark-label">{mark.label.charAt(0)}</span>
            </div>
          ),
        )}
      </div>
      <div className="band-ends small muted">
        <span>{t("sizing.band.low", { value: props.format(props.low) })}</span>
        <span>{t("sizing.band.todayIs", { value: props.format(props.today) })}</span>
        <span>{t("sizing.band.high", { value: props.format(props.high) })}</span>
      </div>
    </div>
  );
}
