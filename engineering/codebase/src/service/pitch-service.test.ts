import ExcelJS from "exceljs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { User } from "../domain/portfolio.ts";
import { exportPitchWorkbook } from "../io/pitch-excel.ts";
import type { Wire } from "../io/wire.ts";
import type { Decimal } from "../model/decimal.ts";
import { pitchLines } from "./pitch-lines-service.ts";
import type { PitchLines, YearOnLines } from "./pitch-lines-service.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { ConflictError } from "./errors.ts";
import { acceptSuggestion } from "./inbox-service.ts";
import { freezePitch, getPitch, pitchContent, pitchIsFrozen } from "./pitch-service.ts";
import type { PitchContent, PitchView } from "./pitch-service.ts";
import { setDriverTarget } from "./sizing-service.ts";
import { addDriver } from "./value-driver-service.ts";

// The pitch (PRD 06): the case as one story, frozen for approval, the same
// numbers in the page and the workbook.

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-12-02";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "pitch-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

// The demo's first take kept as it is, and the target set: a sized case.
function sizeTheCase(): void {
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
  for (const suggestion of listSuggestions(database, CASE, "pending")) {
    acceptSuggestion(database, suggestion.id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
  }
  setDriverTarget(database, PIX, "monthlyRetention", { value: decimalFromString("0.9857"), byMonth: 9 }, ANA, TODAY);
}

describe("the pitch", (): void => {
  it("tells the case from what the steps decided, with the model's results", (): void => {
    sizeTheCase();
    const pitch: PitchView = getPitch(database, PIX, TODAY);
    expect(pitch.live.results).not.toBeNull();
    expect(pitch.live.sizing.drivers[0]?.goal.target?.value.toString()).toBe("0.9857");
    expect(pitch.live.evidence.length).toBe(2);
    expect(pitch.live.considered.questions.length).toBeGreaterThan(0);
    expect(pitch.frozen).toEqual([]);
  });

  it("can't be frozen before the case runs", (): void => {
    expect((): PitchView => freezePitch(database, PIX, ANA, TODAY)).toThrow(ConflictError);
  });

  it("freezes a version that later changes don't touch, and that finishes the step", (): void => {
    sizeTheCase();
    expect(pitchIsFrozen(database, PIX)).toBe(false);
    const frozen: PitchView = freezePitch(database, PIX, ANA, TODAY);
    expect(frozen.frozen.map((version: PitchView["frozen"][number]): number => version.version)).toEqual([1]);
    setDriverTarget(database, PIX, "monthlyRetention", { value: decimalFromString("0.987"), byMonth: 12 }, ANA, TODAY);
    expect(pitchContent(database, PIX, 1, TODAY).sizing.drivers[0]?.goal.target?.value).toBe("0.9857");
    expect(pitchIsFrozen(database, PIX)).toBe(true);
  });

  it("exports a workbook with the summary, the monthly P&L, the assumptions and the evidence", async (): Promise<void> => {
    sizeTheCase();
    const content: Wire<PitchContent> = pitchContent(database, PIX, null, TODAY);
    const lines: PitchLines | null = pitchLines(database, PIX, content);
    const file: Buffer = await exportPitchWorkbook(content, { version: null, frozenOn: null, frozenBy: null }, "en", lines);
    const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(new Uint8Array(file).buffer);
    expect(workbook.worksheets.map((sheet: ExcelJS.Worksheet): string => sheet.name)).toEqual(["Summary", "Monthly P&L", "Company P&L lines", "Assumptions", "Evidence"]);
    expect(workbook.getWorksheet("Monthly P&L")?.rowCount).toBe(37);
    // The case on Digital account's lines: gross revenue and fixed costs
    // until the product team picks others; three years a scenario.
    expect(lines?.revenueLine).toEqual({ category: "grossRevenue", name: null });
    expect(lines?.years.base).toHaveLength(3);
    // Gross less taxes is the case's net revenue change; net impact is the same.
    const yearOne: YearOnLines | undefined = lines?.years.base[0];
    let netRevenue: Decimal = decimalFromString("0");
    for (const row of content.results?.scenarios.base.rows.slice(0, 12) ?? []) {
      netRevenue = netRevenue.plus(decimalFromString(row.incrementalNetRevenue));
    }
    expect(yearOne?.grossRevenue.minus(yearOne.revenueTaxes).toFixed(6)).toBe(netRevenue.toFixed(6));
  });
});
