import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import { getCaseView, runCase } from "../../src/service/case-service.ts";
import type { CaseResults, CaseView } from "../../src/service/case-service.ts";
import { openDatabase } from "../../src/storage/database.ts";
import { runWhatIf } from "./what-if.ts";
import type { Explored, WhatIf } from "./what-if.ts";
import type { Wire } from "./wire.ts";

const CASE: string = "taruma-pix-chatbot";

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "what-if-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

// The case as the browser receives it: through JSON, decimals as text.
function wireView(): Wire<CaseView> {
  const parsed: Wire<CaseView> = JSON.parse(JSON.stringify(getCaseView(database, CASE)));
  return parsed;
}

describe("live what-if in the browser (PRD 05, R5)", (): void => {
  it("gives exactly the server's base results when nothing is dragged", (): void => {
    const server: CaseResults = runCase(database, CASE);
    const browser: WhatIf | null = runWhatIf(wireView(), new Map(), server.paybackTarget.month);
    expect(browser?.paybackMonth).toBe(server.scenarios.base.paybackMonth);
    expect(browser?.netImpactAtHorizon.toString()).toBe(server.scenarios.base.netImpactAtHorizon.toString());
    expect(JSON.stringify(browser?.breakEven)).toBe(JSON.stringify(server.breakEven));
  });

  it("moves payback when a feature assumption is dragged, without saving anything", (): void => {
    const explored: Explored = new Map([["retentionGainAmongFeatureUsers", "0.004"]]);
    const dragged: WhatIf | null = runWhatIf(wireView(), explored, 12);
    expect(dragged?.paybackMonth ?? 99).toBeGreaterThan(16);
    expect(runCase(database, CASE).scenarios.base.paybackMonth).toBe(16);
  });
});
