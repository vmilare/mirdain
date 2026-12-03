import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import { PLANTED_ISSUE_MONTH, writeDemoStatements } from "../../demo/taruma-statements.ts";
import type { Lever } from "../domain/levers.ts";
import type { User } from "../domain/portfolio.ts";
import type { ReplayMonth, StatementIssue } from "../model/company/statements.ts";
import { openDatabase } from "../storage/database.ts";
import { getCompanySetup, signProfile, uploadStatements } from "./company-setup-service.ts";
import type { CompanySetupView, ProductReplay } from "./company-setup-service.ts";
import { ForbiddenError } from "./errors.ts";
import { getProductLevers } from "./lever-service.ts";
import type { ProductLevers } from "./lever-service.ts";

// Company setup (PRD 02): Finance uploads the past statements, the app
// checks them and replays the revenue, Finance signs, and the cases take
// the company's own figures instead of the standard template.

const TODAY: string = "2026-12-02";
const CARLA: User = { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;
let file: Buffer;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "company-setup-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  await writeDemoStatements(join(folder, "statements.xlsx"));
  file = readFileSync(join(folder, "statements.xlsx"));
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function lever(levers: ProductLevers, id: string): Lever | undefined {
  return levers.levers.find((item: Lever): boolean => item.id === id);
}

describe("company setup", (): void => {
  it("reads the 24 months and flags only the planted month", async (): Promise<void> => {
    const view: CompanySetupView = await uploadStatements(database, file, "taruma-statements.xlsx", CARLA, TODAY);
    expect(view.upload?.months).toHaveLength(24);
    expect(view.issues.map((issue: StatementIssue): string => `${issue.kind} ${issue.month}`)).toEqual([`tax-rate-outlier ${PLANTED_ISSUE_MONTH}`]);
  });

  it("replays the digital account's revenue from its figures, within 2% each month", async (): Promise<void> => {
    const view: CompanySetupView = await uploadStatements(database, file, "s.xlsx", CARLA, TODAY);
    const account: ProductReplay | undefined = view.replay.find((item: ProductReplay): boolean => item.productId === "digital-account");
    expect(account?.months.length).toBe(12);
    expect(account?.months.every((month: ReplayMonth): boolean => month.matches)).toBe(true);
  });

  it("shows the runway: cash ÷ the average monthly fall", async (): Promise<void> => {
    const view: CompanySetupView = await uploadStatements(database, file, "s.xlsx", CARLA, TODAY);
    expect(view.runway?.burnPerMonth?.toString()).toBe("11800000");
    expect(view.runway?.months?.toFixed(1)).toBe("30.2");
  });

  it("only Finance signs, and the cases then use the company's own figures", async (): Promise<void> => {
    expect(lever(getProductLevers(database, "digital-account"), "revenueTaxRate")?.suggested).toBe(true);
    await uploadStatements(database, file, "s.xlsx", CARLA, TODAY);
    expect((): CompanySetupView => signProfile(database, ANA, TODAY)).toThrow(ForbiddenError);
    const signed: CompanySetupView = signProfile(database, CARLA, TODAY);
    expect(signed.signedIsLatest).toBe(true);
    const levers: ProductLevers = getProductLevers(database, "digital-account");
    expect(levers.profileSigned).toBe(true);
    expect(lever(levers, "revenueTaxRate")?.value.toFixed(4)).toBe("0.0965");
    expect(lever(levers, "revenueTaxRate")?.suggested).toBe(false);
    expect(lever(levers, "revenueTaxRate")?.owner).toBe("Carla Mendes");
    expect(lever(levers, "incomeTaxRate")?.value.toFixed(2)).toBe("0.31");
  });

  it("doesn't let a PM upload the statements", async (): Promise<void> => {
    await expect(uploadStatements(database, file, "s.xlsx", ANA, TODAY)).rejects.toThrow(ForbiddenError);
    expect(getCompanySetup(database).upload).toBeNull();
  });
});
