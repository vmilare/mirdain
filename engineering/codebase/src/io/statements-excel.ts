import ExcelJS from "exceljs";
import en from "../../web/locales/en.json" with { type: "json" };
import ptBR from "../../web/locales/pt-BR.json" with { type: "json" };
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { COMPANY_LINES, PRODUCT_LINES } from "../model/company/statements.ts";
import type { StatementLine, StatementRow } from "../model/company/statements.ts";
import { ValidationError } from "../service/errors.ts";

// The company's past statements as Finance fills them in (PRD 02, R3): one
// sheet, a row per product and line, a column per month, the way FP&A
// sheets usually are. Read as it is; each figure keeps its cell, so the
// profile can point back to it (R4).

export const STATEMENTS_SHEET: string = "Income statement";
const COMPANY_ROW: string = "Company";

export type StatementsLanguage = "en" | "pt-BR";

export interface ProductName {
  id: string;
  name: string;
}

// The template: the company's products, the lines, and 24 months ending
// with `lastMonth` ("YYYY-MM"), empty for Finance to fill.
export async function statementsTemplate(products: ProductName[], lastMonth: string, language: StatementsLanguage): Promise<Buffer> {
  return writeStatements(products, monthsEndingWith(lastMonth, 24), new Map(), language);
}

// A filled workbook: the demo's fictional statements (rows by product id).
export async function writeStatements(products: ProductName[], months: string[], values: Map<string, Decimal>, language: StatementsLanguage): Promise<Buffer> {
  const labels: Record<string, string> = (language === "pt-BR" ? ptBR : en).company.lines;
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(STATEMENTS_SHEET);
  sheet.columns = [{ width: 24 }, { width: 26 }].concat(months.map((): { width: number } => ({ width: 14 })));
  sheet.addRow(["Product", "Line"].concat(months)).font = { bold: true };
  for (const product of products) {
    for (const line of PRODUCT_LINES) {
      sheet.addRow(rowCells(product.name, labels[line] ?? line, product.id, line, months, values));
    }
  }
  for (const line of COMPANY_LINES) {
    sheet.addRow(rowCells(COMPANY_ROW, labels[line] ?? line, null, line, months, values));
  }
  const data: ExcelJS.Buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}

function rowCells(productLabel: string, lineLabel: string, productId: string | null, line: StatementLine, months: string[], values: Map<string, Decimal>): (string | number | null)[] {
  const cells: (string | number | null)[] = [productLabel, lineLabel];
  for (const month of months) {
    const value: Decimal | undefined = values.get(valueKey(month, productId, line));
    cells.push(value === undefined ? null : Number(value.toString()));
  }
  return cells;
}

export function valueKey(month: string, productId: string | null, line: StatementLine): string {
  return `${month}|${productId ?? "company"}|${line}`;
}

// Reads an uploaded workbook. Products are matched by name (or id), lines
// by their label in either language (or their key). Empty cells are left
// out: the checks then say what's missing.
export async function parseStatements(file: Buffer, products: ProductName[]): Promise<StatementRow[]> {
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(new Uint8Array(file).buffer);
  } catch (error: unknown) {
    throw new ValidationError("The file isn't a valid .xlsx workbook");
  }
  const sheet: ExcelJS.Worksheet | undefined = workbook.getWorksheet(STATEMENTS_SHEET) ?? workbook.worksheets[0];
  if (sheet === undefined) {
    throw new ValidationError("The workbook has no sheets");
  }
  const months: Map<number, string> = monthColumns(sheet.getRow(1));
  if (months.size === 0) {
    throw new ValidationError(`The first row of "${sheet.name}" must have the months as YYYY-MM, from the third column on`);
  }
  const lines: Map<string, StatementLine> = lineNames();
  const rows: StatementRow[] = [];
  sheet.eachRow((row: ExcelJS.Row, rowNumber: number): void => {
    if (rowNumber === 1) {
      return;
    }
    const productText: string = textOf(row.getCell(1).value).trim();
    const lineText: string = textOf(row.getCell(2).value).trim().toLowerCase();
    if (productText === "" && lineText === "") {
      return;
    }
    const line: StatementLine | undefined = lines.get(lineText);
    if (line === undefined) {
      throw new ValidationError(`Row ${rowNumber}: unknown line "${textOf(row.getCell(2).value)}"`);
    }
    const productId: string | null = productText.toLowerCase() === COMPANY_ROW.toLowerCase() || productText.toLowerCase() === "empresa" ? null : productIdOf(productText, products, rowNumber);
    for (const [column, month] of months) {
      const cell: ExcelJS.Cell = row.getCell(column);
      const value: Decimal | null = decimalOf(cell.value, rowNumber, column);
      if (value !== null) {
        rows.push({ month: month, productId: productId, line: line, value: value, cell: `${sheet.name}!${cell.address}` });
      }
    }
  });
  return rows;
}

function monthColumns(header: ExcelJS.Row): Map<number, string> {
  const months: Map<number, string> = new Map<number, string>();
  header.eachCell((cell: ExcelJS.Cell, column: number): void => {
    if (column < 3) {
      return;
    }
    const value: ExcelJS.CellValue = cell.value;
    if (value instanceof Date) {
      months.set(column, `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}`);
      return;
    }
    const text: string = textOf(value).trim();
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) {
      months.set(column, text);
    }
  });
  return months;
}

function lineNames(): Map<string, StatementLine> {
  const names: Map<string, StatementLine> = new Map<string, StatementLine>();
  const all: StatementLine[] = [];
  for (const line of PRODUCT_LINES) {
    all.push(line);
  }
  for (const line of COMPANY_LINES) {
    all.push(line);
  }
  const englishLabels: Record<string, string> = en.company.lines;
  const portugueseLabels: Record<string, string> = ptBR.company.lines;
  for (const line of all) {
    names.set(line.toLowerCase(), line);
    const english: string | undefined = englishLabels[line];
    const portuguese: string | undefined = portugueseLabels[line];
    if (english !== undefined) {
      names.set(english.toLowerCase(), line);
    }
    if (portuguese !== undefined) {
      names.set(portuguese.toLowerCase(), line);
    }
  }
  return names;
}

function productIdOf(text: string, products: ProductName[], rowNumber: number): string {
  const wanted: string = text.toLowerCase();
  for (const product of products) {
    if (product.name.toLowerCase() === wanted || product.id === wanted) {
      return product.id;
    }
  }
  throw new ValidationError(`Row ${rowNumber}: no product named "${text}"`);
}

function textOf(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "object" && "richText" in value) {
    return value.richText.map((part: ExcelJS.RichText): string => part.text).join("");
  }
  return String(value);
}

// A cell's number as an exact decimal. Excel stores numbers as floats; the
// text of the float is what Finance typed in nearly every case, and from
// here on it's a Decimal (core principle 5).
function decimalOf(value: ExcelJS.CellValue, rowNumber: number, column: number): Decimal | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (typeof value === "number") {
    return decimalFromString(Number.isInteger(value) ? String(value) : value.toPrecision(15).replace(/\.?0+$/, ""));
  }
  if (typeof value === "object" && "result" in value && typeof value.result === "number") {
    return decimalFromString(value.result.toPrecision(15).replace(/\.?0+$/, ""));
  }
  const text: string = textOf(value).trim().replace(",", ".");
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    return decimalFromString(text);
  }
  throw new ValidationError(`Row ${rowNumber}, column ${column}: "${textOf(value)}" isn't a number`);
}

export function monthsEndingWith(lastMonth: string, count: number): string[] {
  const [yearText, monthText] = lastMonth.split("-");
  let year: number = Number(yearText);
  let month: number = Number(monthText);
  const months: string[] = [];
  for (let index: number = 0; index < count; index++) {
    months.unshift(`${year}-${String(month).padStart(2, "0")}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return months;
}
