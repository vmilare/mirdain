import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { parseAssumptionsImport } from "../src/io/excel.ts";
import type { AssumptionFlag } from "../src/ledger/confidence.ts";
import { getCaseView, runCase } from "../src/service/case-service.ts";
import type { AssumptionView, CaseResults, CaseView } from "../src/service/case-service.ts";
import { listInbox } from "../src/service/inbox-service.ts";
import { openDatabase } from "../src/storage/database.ts";
import { loadDemo } from "./load-demo.ts";
import { DEMO_INITIATIVE } from "./taruma-case.ts";

// The demo must always load and tell its story; a broken demo found on stage
// is the worst kind of bug.
describe("demo case", async (): Promise<void> => {
  const folder: string = mkdtempSync(join(tmpdir(), "case-lab-demo-"));
  const path: string = join(folder, "demo.sqlite");
  const baselinePath: string = join(folder, "baseline.xlsx");
  await loadDemo(path, baselinePath);
  const baselineRows: number = (await parseAssumptionsImport(readFileSync(baselinePath))).length;
  const database: DatabaseSync = openDatabase(path);
  const view: CaseView = getCaseView(database, DEMO_INITIATIVE.id);
  const results: CaseResults = runCase(database, DEMO_INITIATIVE.id);
  const pendingCount: number = listInbox(database, DEMO_INITIATIVE.id, "pending").length;
  database.close();
  rmSync(folder, { recursive: true });

  it("writes a baseline workbook the import accepts", (): void => {
    expect(baselineRows).toBe(18);
  });

  function flagsOf(key: string): string[] {
    const found: AssumptionView | undefined = view.assumptions.find((item: AssumptionView): boolean => item.assumption.key === key);
    return (found?.flags ?? []).map((flag: AssumptionFlag): string => flag.kind);
  }

  it("is complete and runs in every scenario", (): void => {
    expect(view.missing).toEqual([]);
    expect(results.scenarios.base.paybackMonth).toBe(16);
    expect(results.scenarios.optimistic.paybackMonth).not.toBeNull();
  });

  it("has a break-even below the base case's assumed gain", (): void => {
    expect(results.breakEven.kind).toBe("found");
  });

  it("shows the flags the story needs", (): void => {
    expect(flagsOf("retentionGainAmongFeatureUsers")).toContain("effect-without-controlled-test");
    expect(flagsOf("chatbotPixAdoption")).toEqual([]);
    expect(flagsOf("fraudAndErrorLossRate")).toContain("confidence-above-evidence");
    expect(flagsOf("oneOffSecurityCost")).toContain("no-evidence");
  });

  it("starts with suggestions waiting in the inbox", (): void => {
    expect(pendingCount).toBe(7);
  });

  it("shows an earlier value in the squad cost's history", (): void => {
    const squad: AssumptionView | undefined = view.assumptions.find(
      (item: AssumptionView): boolean => item.assumption.key === "squadMonthlyCost",
    );
    expect(squad?.assumption.history).toHaveLength(1);
  });
});
