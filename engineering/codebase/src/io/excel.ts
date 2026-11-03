import ExcelJS from "exceljs";
import { z } from "zod";
import en from "../../web/locales/en.json" with { type: "json" };
import ptBR from "../../web/locales/pt-BR.json" with { type: "json" };
import type { AssumptionKey, ScenarioValues, Unit } from "../domain/assumption.ts";
import { RETENTION_ASSUMPTION_KEYS, RETENTION_TEMPLATE } from "../ledger/retention-template.ts";
import type { ActualEntry } from "../model/actuals.ts";
import type { Decimal } from "../model/decimal.ts";
import type { PnlLine, PnlMonth } from "../model/retention-case.ts";
import { PNL_LINES } from "../model/retention-case.ts";
import { SCENARIO_NAMES } from "../model/scenarios.ts";
import type { AssumptionView, CaseResults, CaseView } from "../service/case-service.ts";
import { ValidationError } from "../service/errors.ts";
import { decimalTextSchema, pnlLineSchema } from "./schemas.ts";

// Excel export and import (F16). CFOs and FP&A work in Excel, and the
// baseline and actuals already live in spreadsheets.
//
// Two conversions happen at this edge, on purpose:
// - Export: Excel stores every number as a float. Money is rounded to cents
//   (half-even) before it's written, and up to about 10^13 reais a float holds
//   a value with cents exactly. The model's own numbers never leave as floats
//   anywhere else.
// - Import: Excel gives numbers back as floats. They're turned into their
//   shortest text form ("0.015"), which is what the person typed, and then
//   checked like any other outside data.

export type ReportLanguage = "en" | "pt-BR";

type Labels = typeof en;

function labelsFor(language: ReportLanguage): Labels {
  return language === "pt-BR" ? ptBR : en;
}

const CUSTOMER_LINES: PnlLine[] = ["customersWithout", "customersWith", "featureUsers", "incrementalCustomers"];

// Lines a PM can usually measure each month, pre-filled in the actuals template.
export const TRACKED_LINES: PnlLine[] = ["featureUsers", "squadCost", "aiCost", "fraudAndErrorLosses"];

const MONEY_FORMAT: string = "#,##0.00";
const COUNT_FORMAT: string = "#,##0";
const PERCENT_FORMAT: string = "0.000%";

// The value Excel will store: rounded first, then a JavaScript number.
function toCellNumber(value: Decimal, decimals: number): number {
  return Number(value.toDecimalPlaces(decimals).toString());
}

function formatForUnit(unit: Unit): string {
  if (unit === "brl") {
    return MONEY_FORMAT;
  }
  if (unit === "fraction") {
    return PERCENT_FORMAT;
  }
  return "#,##0.##";
}

// ---------- Export ----------

export async function exportCaseWorkbook(
  view: CaseView,
  results: CaseResults | null,
  language: ReportLanguage,
): Promise<Buffer> {
  const labels: Labels = labelsFor(language);
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  addCaseSheet(workbook, view, results, labels);
  addAssumptionsSheet(workbook, view, labels);
  if (results !== null) {
    for (const scenario of SCENARIO_NAMES) {
      addPnlSheet(workbook, `${labels.tabs.pnl} · ${labels.scenario[scenario]}`, results.scenarios[scenario].rows, labels);
    }
  }
  return toBuffer(workbook);
}

function addCaseSheet(workbook: ExcelJS.Workbook, view: CaseView, results: CaseResults | null, labels: Labels): void {
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.app.case);
  sheet.columns = [{ width: 36 }, { width: 80 }];
  sheet.addRow([labels.case.question, view.initiative.question]);
  sheet.addRow([labels.app.case, view.initiative.name]);
  sheet.addRow(["", ""]);
  if (results === null) {
    return;
  }
  for (const scenario of SCENARIO_NAMES) {
    const payback: number | null = results.scenarios[scenario].paybackMonth;
    sheet.addRow([labels.scenario[scenario], payback === null ? "—" : labels.pnl.month.replace("{{month}}", String(payback))]);
  }
  if (results.breakEven.kind === "found") {
    const row: ExcelJS.Row = sheet.addRow([labels.assumption.label.retentionGainAmongFeatureUsers, toCellNumber(results.breakEven.retentionGain, 6)]);
    row.getCell(2).numFmt = PERCENT_FORMAT;
  }
  sheet.getColumn(1).font = { bold: true };
}

function addAssumptionsSheet(workbook: ExcelJS.Workbook, view: CaseView, labels: Labels): void {
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(labels.tabs.assumptions);
  sheet.columns = [
    { header: labels.tabs.assumptions, width: 44 },
    { header: labels.assumption.pessimistic, width: 14 },
    { header: labels.assumption.base, width: 14 },
    { header: labels.assumption.optimistic, width: 14 },
    { header: labels.assumption.confidence, width: 12 },
    { header: labels.assumption.owner, width: 24 },
    { header: labels.assumption.source, width: 16 },
    { header: labels.assumption.evidence, width: 80 },
  ];
  sheet.getRow(1).font = { bold: true };
  for (const item of view.assumptions) {
    addAssumptionRow(sheet, item, labels);
  }
}

function addAssumptionRow(sheet: ExcelJS.Worksheet, item: AssumptionView, labels: Labels): void {
  const key: AssumptionKey = item.assumption.key;
  const values: ScenarioValues = item.assumption.current.values;
  const evidence: string[] = [];
  for (const piece of item.assumption.evidence) {
    evidence.push(`${labels.evidenceType[piece.type]}: ${piece.description} (${piece.reference})`);
  }
  const row: ExcelJS.Row = sheet.addRow([
    labels.assumption.label[key],
    toCellNumber(values.pessimistic, 8),
    toCellNumber(values.base, 8),
    toCellNumber(values.optimistic, 8),
    labels.confidence[item.assumption.current.confidence],
    item.assumption.current.owner,
    labels.source[item.assumption.current.source],
    evidence.join("\n"),
  ]);
  for (const column of [2, 3, 4]) {
    row.getCell(column).numFmt = formatForUnit(item.assumption.unit);
  }
}

function addPnlSheet(workbook: ExcelJS.Workbook, name: string, rows: PnlMonth[], labels: Labels): void {
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(name);
  const header: string[] = [labels.pnl.line];
  for (const row of rows) {
    header.push(labels.pnl.month.replace("{{month}}", String(row.month)));
  }
  sheet.addRow(header).font = { bold: true };
  sheet.getColumn(1).width = 36;
  for (const line of PNL_LINES) {
    const isCustomers: boolean = CUSTOMER_LINES.includes(line);
    const cells: (string | number)[] = [labels.pnl.lines[line]];
    for (const row of rows) {
      cells.push(toCellNumber(row[line], isCustomers ? 0 : 2));
    }
    const added: ExcelJS.Row = sheet.addRow(cells);
    added.numFmt = isCustomers ? COUNT_FORMAT : MONEY_FORMAT;
  }
  sheet.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];
}

// ---------- Templates ----------

const ASSUMPTION_SHEET: string = "assumptions";
const ACTUALS_SHEET: string = "actuals";

// One row per assumption, pre-filled with the current values. The first
// column is the key the import reads; the label is only for the person.
export async function assumptionsTemplate(view: CaseView, language: ReportLanguage): Promise<Buffer> {
  const labels: Labels = labelsFor(language);
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(ASSUMPTION_SHEET);
  sheet.columns = [
    { header: "key", width: 40 },
    { header: labels.tabs.assumptions, width: 44 },
    { header: "pessimistic", width: 14 },
    { header: "base", width: 14 },
    { header: "optimistic", width: 14 },
  ];
  sheet.getRow(1).font = { bold: true };
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    const found: AssumptionView | undefined = view.assumptions.find((item: AssumptionView): boolean => item.assumption.key === key);
    const cells: (string | number)[] = [key, labels.assumption.label[key]];
    if (found !== undefined) {
      cells.push(toCellNumber(found.assumption.current.values.pessimistic, 8));
      cells.push(toCellNumber(found.assumption.current.values.base, 8));
      cells.push(toCellNumber(found.assumption.current.values.optimistic, 8));
    }
    const row: ExcelJS.Row = sheet.addRow(cells);
    for (const column of [3, 4, 5]) {
      row.getCell(column).numFmt = formatForUnit(RETENTION_TEMPLATE[key].unit);
    }
  }
  return toBuffer(workbook);
}

// One row per month for the lines a PM can usually measure; values empty.
export async function actualsTemplate(horizonMonths: number, language: ReportLanguage): Promise<Buffer> {
  const labels: Labels = labelsFor(language);
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(ACTUALS_SHEET);
  sheet.columns = [
    { header: "month", width: 8 },
    { header: "line", width: 24 },
    { header: labels.pnl.line, width: 36 },
    { header: "value", width: 16 },
  ];
  sheet.getRow(1).font = { bold: true };
  for (let month: number = 1; month <= horizonMonths; month++) {
    for (const line of TRACKED_LINES) {
      sheet.addRow([month, line, labels.pnl.lines[line]]);
    }
  }
  return toBuffer(workbook);
}

// ---------- Import ----------

export interface ImportedAssumption {
  key: AssumptionKey;
  values: ScenarioValues;
}

// Rows with all three values empty are skipped; a row with only some of them
// is an error, because a half-filled row is more likely a mistake than intent.
export async function parseAssumptionsImport(file: Buffer): Promise<ImportedAssumption[]> {
  const sheet: ExcelJS.Worksheet = await readSheet(file, ASSUMPTION_SHEET);
  const imported: ImportedAssumption[] = [];
  for (let rowNumber: number = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row: ExcelJS.Row = sheet.getRow(rowNumber);
    const key: string | null = cellText(row.getCell(1).value);
    const pessimistic: string | null = cellText(row.getCell(3).value);
    const base: string | null = cellText(row.getCell(4).value);
    const optimistic: string | null = cellText(row.getCell(5).value);
    if (key === null || (pessimistic === null && base === null && optimistic === null)) {
      continue;
    }
    imported.push({ key: requireKey(key, rowNumber), values: requireValues(pessimistic, base, optimistic, rowNumber) });
  }
  return imported;
}

export async function parseActualsImport(file: Buffer): Promise<ActualEntry[]> {
  const sheet: ExcelJS.Worksheet = await readSheet(file, ACTUALS_SHEET);
  const entries: ActualEntry[] = [];
  for (let rowNumber: number = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row: ExcelJS.Row = sheet.getRow(rowNumber);
    const valueText: string | null = cellText(row.getCell(4).value);
    if (valueText === null) {
      continue;
    }
    const month: number = Number(cellText(row.getCell(1).value));
    if (!Number.isSafeInteger(month) || month < 1) {
      throw new ValidationError(`Row ${rowNumber}: the month must be a whole number from 1`);
    }
    const line: PnlLine = parseOrExplain(pnlLineSchema, cellText(row.getCell(2).value), rowNumber, "line");
    entries.push({ month: month, line: line, value: parseOrExplain(decimalTextSchema, valueText, rowNumber, "value") });
  }
  return entries;
}

function requireKey(text: string, rowNumber: number): AssumptionKey {
  const key: AssumptionKey | undefined = RETENTION_ASSUMPTION_KEYS.find((item: AssumptionKey): boolean => item === text);
  if (key === undefined) {
    throw new ValidationError(`Row ${rowNumber}: unknown assumption "${text}"`);
  }
  return key;
}

function requireValues(
  pessimistic: string | null,
  base: string | null,
  optimistic: string | null,
  rowNumber: number,
): ScenarioValues {
  if (pessimistic === null || base === null || optimistic === null) {
    throw new ValidationError(`Row ${rowNumber}: fill in all three values, or none`);
  }
  return {
    pessimistic: parseOrExplain(decimalTextSchema, pessimistic, rowNumber, "pessimistic"),
    base: parseOrExplain(decimalTextSchema, base, rowNumber, "base"),
    optimistic: parseOrExplain(decimalTextSchema, optimistic, rowNumber, "optimistic"),
  };
}

// Checks one cell with a schema; the error names the row and column, which
// is what a person fixing a spreadsheet needs.
function parseOrExplain<T>(schema: z.ZodType<T>, value: unknown, rowNumber: number, column: string): T {
  const result: z.ZodSafeParseResult<T> = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(`Row ${rowNumber}, ${column}: "${String(value)}" isn't valid`);
  }
  return result.data;
}

// A cell as text, or null when empty. Excel numbers become their shortest
// text form (0.015 → "0.015"); formulas use their last computed result.
function cellText(value: ExcelJS.CellValue): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "string") {
    const trimmed: string = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (typeof value === "object" && "result" in value) {
    const result: unknown = value.result;
    if (typeof result === "number" || typeof result === "string") {
      return cellText(result);
    }
  }
  throw new ValidationError(`A cell holds something that isn't a number or text: ${JSON.stringify(value)}`);
}

async function readSheet(file: Buffer, name: string): Promise<ExcelJS.Worksheet> {
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  // exceljs declares its own old `Buffer` type, which today's Node Buffer no
  // longer matches. A plain ArrayBuffer copy satisfies both.
  const bytes: ArrayBuffer = new Uint8Array(file).buffer;
  try {
    await workbook.xlsx.load(bytes);
  } catch (error: unknown) {
    throw new ValidationError("The file isn't a valid .xlsx workbook");
  }
  const sheet: ExcelJS.Worksheet | undefined = workbook.getWorksheet(name);
  if (sheet === undefined) {
    throw new ValidationError(`The workbook has no sheet named "${name}". Start from the downloaded template.`);
  }
  return sheet;
}

async function toBuffer(workbook: ExcelJS.Workbook): Promise<Buffer> {
  const data: ExcelJS.Buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}
