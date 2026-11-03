import ExcelJS from "exceljs";
import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { Assumption } from "../domain/assumption.ts";
import type { ActualEntry } from "../model/actuals.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { expectDecimal, itemAt } from "../model/test-helpers.ts";
import { getCaseView, requireAssumption, runCase } from "../service/case-service.ts";
import type { CaseView } from "../service/case-service.ts";
import { ValidationError } from "../service/errors.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "../service/fixtures.ts";
import { importAssumptions } from "../service/import-service.ts";
import {
  actualsTemplate,
  assumptionsTemplate,
  exportCaseWorkbook,
  parseActualsImport,
  parseAssumptionsImport,
  TRACKED_LINES,
} from "./excel.ts";
import type { ImportedAssumption } from "./excel.ts";

async function openWorkbook(file: Buffer): Promise<ExcelJS.Workbook> {
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(new Uint8Array(file).buffer);
  return workbook;
}

// Builds a small workbook in memory, as a person would fill in the template.
async function workbookWith(sheetName: string, rows: (string | number | null)[][]): Promise<Buffer> {
  const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
  const sheet: ExcelJS.Worksheet = workbook.addWorksheet(sheetName);
  for (const row of rows) {
    sheet.addRow(row);
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function caseView(database: DatabaseSync): CaseView {
  return getCaseView(database, TEST_INITIATIVE_ID);
}

describe("Excel export", (): void => {
  it("writes the case, the assumptions and one P&L sheet per scenario", async (): Promise<void> => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const file: Buffer = await exportCaseWorkbook(caseView(database), runCase(database, TEST_INITIATIVE_ID), "en");

    const workbook: ExcelJS.Workbook = await openWorkbook(file);
    const names: string[] = workbook.worksheets.map((sheet: ExcelJS.Worksheet): string => sheet.name);

    expect(names).toEqual(["Case", "Assumptions", "P&L · Pessimistic", "P&L · Base", "P&L · Optimistic"]);
    // Squad cost in month 1 (row 11: header + 9 lines before it; column 2 = month 1).
    expect(workbook.getWorksheet("P&L · Base")?.getRow(11).getCell(2).value).toBe(216000);
  });

  it("uses the chosen language for labels", async (): Promise<void> => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const file: Buffer = await exportCaseWorkbook(caseView(database), null, "pt-BR");

    const workbook: ExcelJS.Workbook = await openWorkbook(file);

    expect(workbook.worksheets.map((sheet: ExcelJS.Worksheet): string => sheet.name)).toEqual(["Caso", "Premissas"]);
  });
});

describe("assumptions template and import", (): void => {
  it("reads back exactly the values it was filled with", async (): Promise<void> => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const template: Buffer = await assumptionsTemplate(caseView(database), "en");

    const rows: ImportedAssumption[] = await parseAssumptionsImport(template);
    const gain: ImportedAssumption | undefined = rows.find(
      (row: ImportedAssumption): boolean => row.key === "retentionGainAmongFeatureUsers",
    );

    expect(rows).toHaveLength(18);
    if (gain === undefined) {
      throw new Error("The template has no row for the retention gain");
    }
    expectDecimal(gain.values.base, "0.01");
  });

  it("imports values as a new revision with source 'import'", async (): Promise<void> => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const file: Buffer = await workbookWith("assumptions", [
      ["key", "label", "pessimistic", "base", "optimistic"],
      ["squadMonthlyCost", "Squad", 130000, 125000, "120000"],
    ]);

    importAssumptions(database, TEST_INITIATIVE_ID, await parseAssumptionsImport(file), "Ana", "2026-11-02");
    const squad: Assumption = requireAssumption(database, TEST_INITIATIVE_ID, "squadMonthlyCost");

    expectDecimal(squad.current.values.base, "125000");
    expect(squad.current.source).toBe("import");
    expect(squad.history).toHaveLength(1);
  });

  it("names the row and column of a bad cell", async (): Promise<void> => {
    const file: Buffer = await workbookWith("assumptions", [
      ["key", "label", "pessimistic", "base", "optimistic"],
      ["interchangeRate", "x", "0.006", "0,7", "0.008"],
    ]);

    await expect(parseAssumptionsImport(file)).rejects.toThrow('Row 2, base: "0,7" isn\'t valid');
  });

  it("refuses a half-filled row and an unknown assumption", async (): Promise<void> => {
    const halfFilled: Buffer = await workbookWith("assumptions", [["key"], ["interchangeRate", "x", "0.006", null, "0.008"]]);
    const unknown: Buffer = await workbookWith("assumptions", [["key"], ["nope", "x", "1", "1", "1"]]);

    await expect(parseAssumptionsImport(halfFilled)).rejects.toThrow("fill in all three");
    await expect(parseAssumptionsImport(unknown)).rejects.toThrow('unknown assumption "nope"');
  });

  it("refuses a file that isn't the template", async (): Promise<void> => {
    const wrongSheet: Buffer = await workbookWith("Sheet1", [["a"]]);

    await expect(parseAssumptionsImport(wrongSheet)).rejects.toThrow(ValidationError);
    await expect(parseAssumptionsImport(Buffer.from("not excel"))).rejects.toThrow("isn't a valid .xlsx");
  });
});

describe("actuals template and import", (): void => {
  it("pre-fills one row per month and tracked line, and skips empty values", async (): Promise<void> => {
    const template: Buffer = await actualsTemplate(3, "en");
    const workbook: ExcelJS.Workbook = await openWorkbook(template);

    expect(workbook.getWorksheet("actuals")?.rowCount).toBe(1 + 3 * TRACKED_LINES.length);
    expect(await parseActualsImport(template)).toEqual([]);
  });

  it("reads filled-in actuals", async (): Promise<void> => {
    const file: Buffer = await workbookWith("actuals", [
      ["month", "line", "label", "value"],
      [1, "squadCost", "Squad", 220000],
      [1, "aiCost", "AI", null],
    ]);

    const entries: ActualEntry[] = await parseActualsImport(file);

    expect(entries).toHaveLength(1);
    expect(itemAt(entries, 0).line).toBe("squadCost");
    expectDecimal(itemAt(entries, 0).value, "220000");
  });
});
