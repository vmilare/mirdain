import type { LineName, PitchLines, YearOnLines } from "../service/pitch-lines-service.ts";
import type { Decimal } from "../model/decimal.ts";
import ExcelJS from "exceljs";
import en from "../../web/locales/en.json" with { type: "json" };
import ptBR from "../../web/locales/pt-BR.json" with { type: "json" };
import type { PaybackTarget } from "../domain/company-goals.ts";
import type { FactorUnit } from "../domain/sizing.ts";
import { SCENARIO_NAMES } from "../model/scenarios.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import type { PitchContent, PitchCost, PitchDriver, PitchEvidence } from "../service/pitch-service.ts";
import type { FactorView, SizingResults } from "../service/sizing-service.ts";
import type { Wire } from "./wire.ts";

// The pitch as an Excel workbook (PRD 06, R4 to R6): the summary with its
// stamp, the feature's monthly P&L per scenario, every assumption with its
// justification and owner, and the evidence. The numbers are the model's,
// from the same pitch the page shows; they become Excel numbers only here,
// at the edge, for Finance to work with.

export type PitchLanguage = "en" | "pt-BR";

// What the stamp says (R5): the live draft, or a frozen version.
export interface PitchStamp {
  version: number | null;
  frozenOn: string | null;
  frozenBy: string | null;
}

type Locale = typeof en;

const MONEY_FORMAT: string = "#,##0.00";
const PERCENT_FORMAT: string = "0.000%";
const COUNT_FORMAT: string = "#,##0.00";

export async function exportPitchWorkbook(pitch: Wire<PitchContent>, stamp: PitchStamp, language: PitchLanguage, lines: PitchLines | null): Promise<Buffer> {
  const text: Locale = language === "pt-BR" ? ptBR : en;
  const labels: Locale["pitch"]["excel"] = text.pitch.excel;
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  addSummary(workbook, pitch, stampText(stamp, labels), text);
  if (pitch.results !== null) {
    addMonthly(workbook, pitch.results, text);
  }
  if (lines !== null) {
    addLines(workbook, lines, text);
  }
  addAssumptions(workbook, pitch, text);
  addEvidence(workbook, pitch.evidence, text);
  const data: ExcelJS.Buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}

function stampText(stamp: PitchStamp, labels: Locale["pitch"]["excel"]): string {
  if (stamp.version === null) {
    return labels.liveDraft;
  }
  return labels.frozen.replace("{{version}}", String(stamp.version)).replace("{{date}}", stamp.frozenOn ?? "").replace("{{name}}", stamp.frozenBy ?? "");
}

function addSummary(workbook: ExcelJS.Workbook, pitch: Wire<PitchContent>, stamp: string, text: Locale): void {
  const labels: Locale["pitch"]["excel"] = text.pitch.excel;
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.summary);
  sheet.columns = [{ width: 38 }, { width: 22 }, { width: 22 }, { width: 22 }];
  sheet.addRow([labels.stamp, stamp]).font = { bold: true };
  sheet.addRow([labels.feature, `${pitch.featureName} · ${pitch.productName}`]);
  sheet.addRow([labels.question, pitch.question]);
  sheet.addRow([labels.ask, pitch.brief.ask ?? ""]);
  sheet.addRow([labels.paybackBy, paybackTargetText(pitch.sizing.paybackTarget, labels)]);
  sheet.addRow([]);
  const header: ExcelJS.Row = sheet.addRow(["", ...scenarioLabels(text)]);
  header.font = { bold: true };
  if (pitch.results !== null) {
    const results: Wire<SizingResults> = pitch.results;
    sheet.addRow([labels.payback, ...perScenario((name: ScenarioName): string | number => paybackText(results.scenarios[name].paybackMonth, labels))]);
    moneyRow(sheet, labels.netProfit, perScenario((name: ScenarioName): number => Number(results.scenarios[name].netImpactAtHorizon)));
    if (results.valuation !== null) {
      moneyRow(sheet, labels.dcf, perScenario((name: ScenarioName): number => Number(results.scenarios[name].value?.presentValue ?? "0")));
      moneyRow(sheet, labels.evSales, perScenario((name: ScenarioName): number => Number(results.scenarios[name].value?.evSalesValue ?? "0")));
    }
  } else {
    sheet.addRow([labels.notRunning]);
  }
  sheet.addRow([]);
  sheet.addRow([labels.targets]).font = { bold: true };
  for (const driver of pitch.sizing.drivers) {
    const target: Wire<PitchDriver>["goal"]["target"] = driver.goal.target;
    sheet.addRow([
      leverName(driver.lever, text),
      Number(driver.today),
      target === null ? labels.noTarget : Number(target.value),
      target === null ? "" : labels.month.replace("{{month}}", String(target.byMonth)),
    ]);
    const row: ExcelJS.Row = sheet.lastRow ?? sheet.addRow([]);
    if (driver.leverUnit === "fraction" || driver.leverUnit === "fraction-per-month") {
      row.getCell(2).numFmt = PERCENT_FORMAT;
      row.getCell(3).numFmt = PERCENT_FORMAT;
    }
  }
}

function addMonthly(workbook: ExcelJS.Workbook, results: Wire<SizingResults>, text: Locale): void {
  const labels: Locale["pitch"]["excel"] = text.pitch.excel;
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.monthly);
  const lines: [string, keyof Wire<SizingResults>["scenarios"]["base"]["rows"][number]][] = [
    [labels.netRevenue, "incrementalNetRevenue"],
    [labels.costs, "featureCosts"],
    [labels.netImpact, "netImpact"],
    [labels.cumulative, "cumulativeNetImpact"],
  ];
  const header: (string | number)[] = [labels.monthColumn];
  for (const name of SCENARIO_NAMES) {
    for (const [label] of lines) {
      header.push(`${scenarioLabel(name, text)} · ${label}`);
    }
  }
  sheet.addRow(header).font = { bold: true };
  sheet.columns = header.map((_value: string | number, index: number): Partial<ExcelJS.Column> => ({ width: index === 0 ? 10 : 22 }));
  const months: number = results.scenarios.base.rows.length;
  for (let index: number = 0; index < months; index++) {
    const cells: (string | number)[] = [index + 1];
    for (const name of SCENARIO_NAMES) {
      const row: Wire<SizingResults>["scenarios"]["base"]["rows"][number] | undefined = results.scenarios[name].rows[index];
      for (const [, key] of lines) {
        cells.push(row === undefined ? 0 : Number(row[key]));
      }
    }
    const added: ExcelJS.Row = sheet.addRow(cells);
    for (let column: number = 2; column <= cells.length; column++) {
      added.getCell(column).numFmt = MONEY_FORMAT;
    }
  }
}

// The case on its product's own P&L lines (R4), by year and scenario.
function addLines(workbook: ExcelJS.Workbook, lines: PitchLines, text: Locale): void {
  const labels: Locale["pitch"]["excel"] = text.pitch.excel;
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.linesSheet);
  const rateSource: string = lines.rateFrom === "statements" ? labels.rateFromStatements : labels.rateFromCase;
  sheet.addRow([interpolate(labels.linesNote, { product: lines.productName, rate: `${lines.revenueTaxRate.times(100).toDecimalPlaces(2).toString()}%`, source: rateSource })]);
  sheet.addRow([]);
  const header: string[] = [lines.productName];
  for (const name of SCENARIO_NAMES) {
    for (const year of lines.years[name]) {
      header.push(`${scenarioLabel(name, text)} · ${interpolate(labels.year, { year: String(year.year) })}`);
    }
  }
  sheet.addRow(header).font = { bold: true };
  sheet.columns = header.map((_value: string, index: number): Partial<ExcelJS.Column> => ({ width: index === 0 ? 36 : 20 }));
  const rows: [string, (year: YearOnLines) => Decimal][] = [
    [lineLabel(lines.revenueLine, text), (year: YearOnLines): Decimal => year.grossRevenue],
    [text.financials.lines.revenueTaxes, (year: YearOnLines): Decimal => year.revenueTaxes],
    [lineLabel(lines.costLine, text), (year: YearOnLines): Decimal => year.costs],
    [labels.netImpact, (year: YearOnLines): Decimal => year.netImpact],
  ];
  for (const [label, read] of rows) {
    const values: number[] = [];
    for (const name of SCENARIO_NAMES) {
      for (const year of lines.years[name]) {
        values.push(read(year).toNumber());
      }
    }
    moneyRow(sheet, label, values);
  }
}

// The product's own line by its name; a standard line by its type's.
function lineLabel(line: LineName, text: Locale): string {
  return line.name ?? text.financials.lines[line.category];
}

// The locale's {{name}} placeholders, filled.
function interpolate(template: string, values: Record<string, string>): string {
  let result: string = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.replace(`{{${key}}}`, value);
  }
  return result;
}

function addAssumptions(workbook: ExcelJS.Workbook, pitch: Wire<PitchContent>, text: Locale): void {
  const labels: Locale["pitch"]["excel"] = text.pitch.excel;
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.assumptions);
  sheet.columns = [{ width: 30 }, { width: 36 }, { width: 10 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 70 }, { width: 22 }, { width: 14 }];
  sheet.addRow([labels.what, labels.factor, labels.unit, ...scenarioLabels(text), labels.why, labels.owner, labels.changedOn]).font = { bold: true };
  if (pitch.sizing.rollout !== null) {
    sheet.addRow([labels.rollout, labels.launch, "", pitch.sizing.rollout.launchMonth, pitch.sizing.rollout.launchMonth, pitch.sizing.rollout.launchMonth, pitch.sizing.rollout.reason, pitch.sizing.rollout.changedBy, pitch.sizing.rollout.changedOn]);
    sheet.addRow([labels.rollout, labels.adoption, "", pitch.sizing.rollout.adoptionMonths, pitch.sizing.rollout.adoptionMonths, pitch.sizing.rollout.adoptionMonths, "", pitch.sizing.rollout.changedBy, pitch.sizing.rollout.changedOn]);
  }
  for (const driver of pitch.sizing.drivers) {
    for (const view of driver.factors) {
      factorRow(sheet, leverName(driver.lever, text), view, text);
    }
  }
  for (const cost of pitch.sizing.costs) {
    for (const view of cost.factors) {
      factorRow(sheet, costLabel(cost, text), view, text);
    }
  }
}

function factorRow(sheet: ExcelJS.Worksheet, what: string, view: Wire<FactorView>, text: Locale): void {
  const current: Wire<FactorView>["current"] = view.current;
  const values: number[] = current === null ? [] : [Number(current.values.pessimistic), Number(current.values.base), Number(current.values.optimistic)];
  const row: ExcelJS.Row = sheet.addRow([
    what,
    view.factor.name === "reach" || view.factor.name === "effect" ? text.sizing.factor.default[view.factor.name] : view.factor.name,
    text.sizing.unit[view.factor.unit],
    ...values,
    current === null ? "" : justification(current.reason),
    current?.owner ?? "",
    current?.changedOn ?? "",
  ]);
  for (const column of [4, 5, 6]) {
    row.getCell(column).numFmt = formatFor(view.factor.unit);
  }
}

function addEvidence(workbook: ExcelJS.Workbook, evidence: Wire<PitchEvidence>[], text: Locale): void {
  const labels: Locale["pitch"]["excel"] = text.pitch.excel;
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.evidence);
  sheet.columns = [{ width: 24 }, { width: 50 }, { width: 22 }, { width: 60 }, { width: 60 }, { width: 60 }, { width: 12 }];
  sheet.addRow([labels.driver, labels.title, labels.strength, labels.finding, labels.quote, labels.sources, labels.date]).font = { bold: true };
  for (const item of evidence) {
    sheet.addRow([leverName(item.lever, text), item.title, text.sizing.evidence.strength[item.strength], item.finding, item.quote, item.sources.join("\n"), item.date]);
  }
}

// ---------- Helpers ----------

function perScenario<T>(value: (name: ScenarioName) => T): T[] {
  const values: T[] = [];
  for (const name of SCENARIO_NAMES) {
    values.push(value(name));
  }
  return values;
}

function moneyRow(sheet: ExcelJS.Worksheet, label: string, values: number[]): void {
  const row: ExcelJS.Row = sheet.addRow([label, ...values]);
  for (const column of [2, 3, 4]) {
    row.getCell(column).numFmt = MONEY_FORMAT;
  }
}

function scenarioLabels(text: Locale): string[] {
  return perScenario((name: ScenarioName): string => scenarioLabel(name, text));
}

function scenarioLabel(name: ScenarioName, text: Locale): string {
  return text.scenario[name];
}

// "Month 14: December 2027, the main goal (EBITDA break-even by 2027)",
// or "Month 36: the case's last month".
function paybackTargetText(target: Wire<PaybackTarget>, labels: Locale["pitch"]["excel"]): string {
  const month: string = labels.month.replace("{{month}}", String(target.month));
  if (target.goal === null) {
    return labels.targetHorizon.replace("{{month}}", month);
  }
  return labels.targetGoal.replace("{{month}}", month).replace("{{byMonth}}", target.goal.byMonth).replace("{{goal}}", target.goal.title);
}

function paybackText(month: number | null, labels: Locale["pitch"]["excel"]): string {
  return month === null ? labels.noPayback : labels.month.replace("{{month}}", String(month));
}

function leverName(lever: string, text: Locale): string {
  const names: Record<string, string> = text.lever.name;
  return names[lever] ?? lever;
}

function costLabel(cost: Wire<PitchCost>, text: Locale): string {
  return `${cost.line.name} (${text.sizing.costs.kind[cost.line.kind]})`;
}

// The value's justification without the "from the first take" label.
function justification(reason: string): string {
  if (!reason.startsWith("From the analyst's draft") && !reason.startsWith("Adapted from the analyst's draft")) {
    return reason;
  }
  const colon: number = reason.indexOf(": ");
  if (colon === -1) {
    return "";
  }
  return reason.slice(colon + 2);
}

function formatFor(unit: FactorUnit): string {
  switch (unit) {
    case "share":
    case "rate":
      return PERCENT_FORMAT;
    case "brl":
      return MONEY_FORMAT;
    case "count":
    case "customers":
      return COUNT_FORMAT;
  }
}
