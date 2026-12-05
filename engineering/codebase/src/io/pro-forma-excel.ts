import ExcelJS from "exceljs";
import type { FinancialLine, FinancialPeriod, LineDetail, ProductFinancialLine } from "../model/company/financials.ts";
import type { Decimal } from "../model/decimal.ts";
import type { ProFormaView } from "../service/company-financials-service.ts";
import en from "../../web/locales/en.json" with { type: "json" };
import ptBR from "../../web/locales/pt-BR.json" with { type: "json" };

// Company projections as a workbook for Finance (PRD 02, R14): the last
// actual period and the projected ones, with the features switched on in
// the scenarios chosen on screen; the three statements one under the
// other, then each product's own lines. Values in BRL, exactly as the
// model computed them: rounding is Excel's display only.

type Locale = typeof en;
export type ProFormaLanguage = "en" | "pt-BR";

type Section = keyof Locale["financials"]["sections"];
type Statement = keyof Locale["financials"]["statements"];

interface Row {
  line: FinancialLine | null;
  section: Section | null;
  bold: boolean;
}

function item(line: FinancialLine): Row {
  return { line: line, section: null, bold: false };
}

function total(line: FinancialLine): Row {
  return { line: line, section: null, bold: true };
}

function heading(section: Section): Row {
  return { line: null, section: section, bold: true };
}

// The same order as the screen (FinancialTable.tsx).
const LAYOUT: [Statement, Row[]][] = [
  ["income", [heading("revenue"), item("grossRevenue"), item("revenueTaxes"), total("netRevenue"), heading("costs"), item("costToServe"), total("grossProfit"), item("acquisitionCost"), item("fixedCosts"), total("operatingExpenses"), heading("result"), total("ebitda"), item("depreciation"), total("operatingProfit"), item("incomeTax"), total("netIncome")]],
  ["balance", [heading("assets"), item("cashAtMonthEnd"), item("customerFunds"), item("receivables"), item("fixedAssets"), total("totalAssets"), heading("liabilities"), item("customerBalances"), item("payables"), total("totalLiabilities"), heading("equity"), item("shareCapital"), item("retainedEarnings"), total("totalEquity"), total("liabilitiesAndEquity")]],
  ["cashFlow", [heading("operating"), item("netIncome"), item("depreciation"), item("workingCapitalChange"), total("operatingCashFlow"), heading("investing"), item("capexOutflow"), total("investingCashFlow"), heading("financing"), item("equityRaised"), total("financingCashFlow"), total("netCashChange"), item("cashAtMonthEnd")]],
];

const PRODUCT_ROWS: ProductFinancialLine[] = ["grossRevenue", "revenueTaxes", "netRevenue", "costToServe", "acquisitionCost", "fixedCosts", "contribution"];

const MONEY_FORMAT: string = "#,##0.00;(#,##0.00)";

export async function exportProForma(view: ProFormaView, language: ProFormaLanguage): Promise<Buffer> {
  const text: Locale = language === "pt-BR" ? ptBR : en;
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(text.proFormaExcel.sheet);
  const columns: FinancialPeriod[] = columnsOf(view);
  sheet.addRow([text.proFormaExcel.title]).font = { bold: true, size: 14 };
  sheet.addRow([appliedText(view, text)]);
  sheet.addRow([text.proFormaExcel.note]);
  sheet.addRow([]);
  sheet.columns = [{ width: 44 }].concat(columns.map((): { width: number } => ({ width: 18 })));
  for (const [statement, rows] of LAYOUT) {
    addHeader(sheet, text.financials.statements[statement], columns, text);
    for (const row of rows) {
      addLine(sheet, row, columns, text);
    }
    sheet.addRow([]);
  }
  addProducts(sheet, view, columns, text);
  const data: ExcelJS.Buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}

function columnsOf(view: ProFormaView): FinancialPeriod[] {
  const columns: FinancialPeriod[] = [];
  if (view.lastActual !== null) {
    columns.push(view.lastActual);
  }
  for (const period of view.periods) {
    columns.push(period);
  }
  return columns;
}

// Which features are on, in which scenario; or none.
function appliedText(view: ProFormaView, text: Locale): string {
  const names: string[] = [];
  for (const selection of view.applied) {
    const feature: ProFormaView["features"][number] | undefined = view.features.find((item: ProFormaView["features"][number]): boolean => item.featureId === selection.featureId);
    names.push(`${feature?.name ?? selection.featureId} (${text.scenario[selection.scenario]})`);
  }
  if (names.length === 0) {
    return text.proFormaExcel.noFeatures;
  }
  return `${text.proFormaExcel.features} ${names.join(", ")}`;
}

function periodLabel(period: FinancialPeriod, text: Locale): string {
  const first: string = period.period.months[0] ?? "";
  const last: string = period.period.months[period.period.months.length - 1] ?? "";
  const span: string = first === last ? first : `${first} – ${last}`;
  return `${span} · ${period.projected ? text.financials.projected : text.financials.actual}`;
}

function addHeader(sheet: ExcelJS.Worksheet, title: string, columns: FinancialPeriod[], text: Locale): void {
  const cells: string[] = [title];
  for (const period of columns) {
    cells.push(periodLabel(period, text));
  }
  const added: ExcelJS.Row = sheet.addRow(cells);
  added.font = { bold: true };
}

function addLine(sheet: ExcelJS.Worksheet, row: Row, columns: FinancialPeriod[], text: Locale): void {
  if (row.line === null) {
    const label: string = row.section === null ? "" : text.financials.sections[row.section];
    sheet.addRow([label]).font = { bold: true, italic: true };
    return;
  }
  const line: FinancialLine = row.line;
  const values: (string | number)[] = [labelOf(line, text)];
  for (const period of columns) {
    values.push(numberOf(period.company[line]));
  }
  money(sheet.addRow(values), row.bold);
}

// Each product's lines, its own lines under their type.
function addProducts(sheet: ExcelJS.Worksheet, view: ProFormaView, columns: FinancialPeriod[], text: Locale): void {
  for (const product of view.products) {
    addHeader(sheet, product.name, columns, text);
    for (const line of PRODUCT_ROWS) {
      const values: (string | number)[] = [productLabel(line, text)];
      for (const period of columns) {
        values.push(numberOf(period.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === product.id)?.lines[line]));
      }
      money(sheet.addRow(values), line === "netRevenue" || line === "contribution");
      for (const own of product.ownLines) {
        if (own.category === line) {
          addOwnLine(sheet, product.id, own, columns, text);
        }
      }
    }
    sheet.addRow([]);
  }
}

function addOwnLine(sheet: ExcelJS.Worksheet, productId: string, own: { id: string; name: string }, columns: FinancialPeriod[], text: Locale): void {
  const values: (string | number)[] = [`   ${text.financials.ownLine.replace("{{name}}", own.name)}`];
  for (const period of columns) {
    const details: LineDetail[] = period.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === productId)?.details ?? [];
    values.push(numberOf(details.find((detail: LineDetail): boolean => detail.lineId === own.id)?.value));
  }
  money(sheet.addRow(values), false);
}

// "contribution" is a product line only, with its own label.
function productLabel(line: ProductFinancialLine, text: Locale): string {
  const labels: Record<string, string> = text.financials.lines;
  return labels[line] ?? text.proFormaExcel.contribution;
}

function labelOf(line: FinancialLine, text: Locale): string {
  const labels: Record<string, string> = text.financials.lines;
  return labels[line] ?? line;
}

function numberOf(value: Decimal | undefined): number | string {
  return value === undefined ? "" : value.toNumber();
}

function money(row: ExcelJS.Row, bold: boolean): void {
  row.font = { bold: bold };
  row.eachCell((cell: ExcelJS.Cell, column: number): void => {
    if (column > 1) {
      cell.numFmt = MONEY_FORMAT;
    }
  });
}
