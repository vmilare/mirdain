import ExcelJS from "exceljs";
import en from "../../web/locales/en.json" with { type: "json" };
import ptBR from "../../web/locales/pt-BR.json" with { type: "json" };
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { BALANCE_LINES, CASH_FLOW_LINES, COMPANY_LINES, INCOME_LINES, PRODUCT_LINES } from "../model/company/statements.ts";
import type { CompanyLine, ProductLine, StatementKind, StatementLine, StatementRow } from "../model/company/statements.ts";
import { ValidationError } from "../service/errors.ts";

// The company's past statements as Finance fills them in (PRD 02, R3): a
// sheet per statement (income statement, balance sheet, cash flow), a row
// per product and line, a column per month, the way FP&A sheets usually
// are. Read as it is; each figure keeps its sheet and cell, so the profile
// and the statements can point back to it (R4).

const COMPANY_ROW: string = "Company";
const STATEMENT_KINDS: StatementKind[] = ["income", "balance", "cashFlow"];

export type StatementsLanguage = "en" | "pt-BR";

export interface ProductName {
  id: string;
  name: string;
}

// A product's own accepted P&L line (founder, 2026-12-04): a row under its
// product, after the five standard ones, read into its type.
export interface OwnLine {
  id: string;
  productId: string;
  name: string;
  category: ProductLine;
}

// The template: the company's products, the lines, and 24 months ending
// with `lastMonth` ("YYYY-MM"), empty for Finance to fill.
export async function statementsTemplate(products: ProductName[], ownLines: OwnLine[], lastMonth: string, language: StatementsLanguage): Promise<Buffer> {
  return writeStatements(products, ownLines, monthsEndingWith(lastMonth, 24), new Map(), language);
}

// A filled workbook: the demo's fictional statements (rows by product id).
export async function writeStatements(products: ProductName[], ownLines: OwnLine[], months: string[], values: Map<string, Decimal>, language: StatementsLanguage): Promise<Buffer> {
  const texts: typeof en = language === "pt-BR" ? ptBR : en;
  const labels: Record<string, string> = texts.company.lines;
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  for (const kind of STATEMENT_KINDS) {
    const sheet: ExcelJS.Worksheet = workbook.addWorksheet(texts.company.sheets[kind]);
    sheet.columns = [{ width: 24 }, { width: 34 }].concat(months.map((): { width: number } => ({ width: 14 })));
    sheet.addRow(["Product", "Line"].concat(months)).font = { bold: true };
    if (kind === "income") {
      for (const product of products) {
        for (const line of PRODUCT_LINES) {
          sheet.addRow(rowCells(product.name, labels[line] ?? line, valueKeys(months, product.id, line), values));
        }
        for (const own of ownLines.filter((item: OwnLine): boolean => item.productId === product.id)) {
          sheet.addRow(rowCells(product.name, own.name, ownLineKeys(months, product.id, own.id), values));
        }
      }
    }
    for (const line of companyLinesOf(kind)) {
      sheet.addRow(rowCells(COMPANY_ROW, labels[line] ?? line, valueKeys(months, null, line), values));
    }
  }
  const data: ExcelJS.Buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}

function companyLinesOf(kind: StatementKind): CompanyLine[] {
  if (kind === "income") {
    return INCOME_LINES;
  }
  if (kind === "balance") {
    return BALANCE_LINES;
  }
  return CASH_FLOW_LINES;
}

// keys: one per month, in the months' order.
function rowCells(productLabel: string, lineLabel: string, keys: string[], values: Map<string, Decimal>): (string | number | null)[] {
  const cells: (string | number | null)[] = [productLabel, lineLabel];
  for (const key of keys) {
    const value: Decimal | undefined = values.get(key);
    cells.push(value === undefined ? null : Number(value.toString()));
  }
  return cells;
}

function valueKeys(months: string[], productId: string | null, line: StatementLine): string[] {
  return months.map((month: string): string => valueKey(month, productId, line));
}

function ownLineKeys(months: string[], productId: string, lineId: string): string[] {
  return months.map((month: string): string => ownLineKey(month, productId, lineId));
}

export function valueKey(month: string, productId: string | null, line: StatementLine): string {
  return `${month}|${productId ?? "company"}|${line}`;
}

export function ownLineKey(month: string, productId: string, lineId: string): string {
  return `${month}|${productId}|line:${lineId}`;
}

// Reads an uploaded workbook: every sheet whose first row has the months.
// Products are matched by name (or id), lines by their label in either
// language (or their key), whatever sheet they're on. Empty cells are left
// out: the checks then say what's missing.
export async function parseStatements(file: Buffer, products: ProductName[], ownLines: OwnLine[]): Promise<StatementRow[]> {
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(new Uint8Array(file).buffer);
  } catch (error: unknown) {
    throw new ValidationError("The file isn't a valid .xlsx workbook");
  }
  const first: ExcelJS.Worksheet | undefined = workbook.worksheets[0];
  if (first === undefined) {
    throw new ValidationError("The workbook has no sheets");
  }
  const rows: StatementRow[] = [];
  let sheetsRead: number = 0;
  for (const sheet of workbook.worksheets) {
    const months: Map<number, string> = monthColumns(sheet.getRow(1));
    if (months.size === 0) {
      continue;
    }
    sheetsRead += 1;
    for (const row of parseSheet(sheet, months, products, ownLines)) {
      rows.push(row);
    }
  }
  if (sheetsRead === 0) {
    throw new ValidationError(`The first row of "${first.name}" must have the months as YYYY-MM, from the third column on`);
  }
  return rows;
}

function parseSheet(sheet: ExcelJS.Worksheet, months: Map<number, string>, products: ProductName[], ownLines: OwnLine[]): StatementRow[] {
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
    const productId: string | null = productText.toLowerCase() === COMPANY_ROW.toLowerCase() || productText.toLowerCase() === "empresa" ? null : productIdOf(productText, products, rowNumber);
    // A product's own line first, then the standard ones.
    const own: OwnLine | undefined = ownLines.find((item: OwnLine): boolean => item.productId === productId && item.name.toLowerCase() === lineText);
    const line: StatementLine | undefined = own === undefined ? lines.get(lineText) : own.category;
    if (line === undefined) {
      throw new ValidationError(`${sheet.name}, row ${rowNumber}: unknown line "${textOf(row.getCell(2).value)}"`);
    }
    for (const [column, month] of months) {
      const cell: ExcelJS.Cell = row.getCell(column);
      const value: Decimal | null = decimalOf(cell.value, rowNumber, column);
      if (value !== null) {
        rows.push({ month: month, productId: productId, line: line, value: value, cell: `${sheet.name}!${cell.address}`, lineId: own === undefined ? null : own.id });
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
  const all: StatementLine[] = (PRODUCT_LINES as StatementLine[]).concat(COMPANY_LINES);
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
