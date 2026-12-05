import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { PnlLine } from "../domain/pnl-lines.ts";
import type { User } from "../domain/portfolio.ts";
import { ownLineKey, parseStatements, valueKey, writeStatements } from "../io/statements-excel.ts";
import { monthsFromStatements } from "../model/company/financials.ts";
import type { FinancialMonth, LineDetail } from "../model/company/financials.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { StatementRow } from "../model/company/statements.ts";
import { openDatabase } from "../storage/database.ts";
import { ownLinesForStatements } from "./company-setup-service.ts";
import { landingTargets, setLanding } from "./feature-landing-service.ts";
import type { FeatureLanding } from "./feature-landing-service.ts";
import { ConflictError, ForbiddenError, ValidationError } from "./errors.ts";
import { acceptedLines, acceptLine, declineLine, getProductLines, proposeLine } from "./pnl-line-service.ts";
import type { ProductLines } from "./pnl-line-service.ts";

const TODAY: string = "2026-12-04";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const CARLA: User = { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "pnl-lines-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function proposeCreditLosses(): PnlLine {
  const lines: ProductLines = proposeLine(database, "partner-credit", { name: "Credit losses", category: "costToServe", reason: "Defaults are the product's biggest cost" }, ANA, TODAY);
  const line: PnlLine | undefined = lines.own[0];
  if (line === undefined) {
    throw new Error("no line");
  }
  return line;
}

describe("a product's own P&L lines (founder, 2026-12-04)", (): void => {
  it("starts with the five standard lines", (): void => {
    expect(getProductLines(database, "partner-credit")).toEqual({ standard: ["grossRevenue", "revenueTaxes", "costToServe", "acquisitionCost", "fixedCosts"], own: [] });
  });

  it("is proposed by the product team and counts once Finance accepts it", (): void => {
    const line: PnlLine = proposeCreditLosses();
    expect(line).toMatchObject({ name: "Credit losses", category: "costToServe", status: "proposed", proposedBy: "Ana Souza" });
    expect(acceptedLines(database)).toEqual([]);
    acceptLine(database, line.id, CARLA, TODAY);
    expect(acceptedLines(database).map((item: PnlLine): string => item.name)).toEqual(["Credit losses"]);
  });

  it("keeps Finance's reason when it declines, and the name is free again", (): void => {
    const line: PnlLine = proposeCreditLosses();
    const after: ProductLines = declineLine(database, line.id, "Book it in cost to serve", CARLA, TODAY);
    expect(after.own[0]).toMatchObject({ status: "declined", note: "Book it in cost to serve", decidedBy: "Carla Mendes" });
    expect(proposeCreditLosses().status).toBe("declined");
    expect(getProductLines(database, "partner-credit").own).toHaveLength(2);
  });

  it("keeps the roles apart, and refuses a name taken or standard", (): void => {
    expect((): ProductLines => proposeLine(database, "partner-credit", { name: "Fraud", category: "costToServe", reason: "x" }, CARLA, TODAY)).toThrow(ForbiddenError);
    const line: PnlLine = proposeCreditLosses();
    expect((): ProductLines => acceptLine(database, line.id, ANA, TODAY)).toThrow(ForbiddenError);
    expect((): PnlLine => proposeCreditLosses()).toThrow(ConflictError);
    expect((): ProductLines => proposeLine(database, "partner-credit", { name: "Gross revenue", category: "grossRevenue", reason: "x" }, ANA, TODAY)).toThrow(ConflictError);
    expect((): ProductLines => proposeLine(database, "partner-credit", { name: "Fraud", category: "costToServe", reason: " " }, ANA, TODAY)).toThrow(ValidationError);
    acceptLine(database, line.id, CARLA, TODAY);
    expect((): ProductLines => acceptLine(database, line.id, CARLA, TODAY)).toThrow(ConflictError);
  });
});

describe("an accepted line in the statements", (): void => {
  it("gets its own row under its product, and its figures sit inside its type", async (): Promise<void> => {
    const line: PnlLine = proposeCreditLosses();
    acceptLine(database, line.id, CARLA, TODAY);
    const products: { id: string; name: string }[] = [{ id: "partner-credit", name: "Partner credit" }];
    const values: Map<string, Decimal> = new Map<string, Decimal>([
      [valueKey("2026-10", "partner-credit", "grossRevenue"), decimalFromString("100")],
      [valueKey("2026-10", "partner-credit", "costToServe"), decimalFromString("20")],
      [ownLineKey("2026-10", "partner-credit", line.id), decimalFromString("15")],
    ]);
    const file: Buffer = await writeStatements(products, ownLinesForStatements(database), ["2026-10"], values, "en");
    const rows: StatementRow[] = await parseStatements(file, products, ownLinesForStatements(database));
    expect(rows.find((row: StatementRow): boolean => row.lineId === line.id)).toMatchObject({ line: "costToServe", value: decimalFromString("15") });

    const month: FinancialMonth | undefined = monthsFromStatements(rows, ["partner-credit"])[0];
    const product: FinancialMonth["products"][number] | undefined = month?.products[0];
    // Cost to serve is the standard 20 plus the 15 of credit losses.
    expect(product?.lines.costToServe?.toString()).toBe("35");
    expect(product?.lines.contribution?.toString()).toBe("65");
    expect(product?.details.map((item: LineDetail): string => `${item.lineId}:${item.value.toString()}`)).toEqual([`${line.id}:15`]);
  });
});

describe("where a feature's money lands (founder, 2026-12-04, 4B)", (): void => {
  it("starts on gross revenue and fixed costs, and moves to the product's own lines", (): void => {
    const pix: string = "pix-through-the-chatbot";
    expect(landingTargets(database, pix)).toEqual({ revenueLine: { category: "grossRevenue", lineId: null }, costLine: { category: "fixedCosts", lineId: null } });
    const lines: ProductLines = proposeLine(database, "digital-account", { name: "Pix revenue", category: "grossRevenue", reason: "Pix apart" }, ANA, TODAY);
    const line: PnlLine | undefined = lines.own[0];
    if (line === undefined) {
      throw new Error("no line");
    }
    // A line not accepted yet can't be landed on.
    expect((): FeatureLanding => setLanding(database, pix, { revenueLineId: line.id, costCategory: "costToServe", costLineId: null }, ANA, TODAY)).toThrow(ValidationError);
    acceptLine(database, line.id, CARLA, TODAY);
    const landing: FeatureLanding = setLanding(database, pix, { revenueLineId: line.id, costCategory: "costToServe", costLineId: null }, ANA, TODAY);
    expect(landing.revenueLine).toEqual({ category: "grossRevenue", lineId: line.id });
    expect(landing.costLine).toEqual({ category: "costToServe", lineId: null });
    expect(landing.options.revenue.map((option: FeatureLanding["options"]["revenue"][number]): string | null => option.name)).toEqual([null, "Pix revenue"]);
    expect((): FeatureLanding => setLanding(database, pix, { revenueLineId: null, costCategory: "fixedCosts", costLineId: null }, CARLA, TODAY)).toThrow(ForbiddenError);
  });
});
