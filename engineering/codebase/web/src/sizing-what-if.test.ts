import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { User } from "../../src/domain/portfolio.ts";
import type { Suggestion } from "../../src/domain/suggestion.ts";
import type { ScenarioName } from "../../src/model/scenarios.ts";
import type { FeatureOutcome } from "../../src/model/sizing/feature-case.ts";
import { goalFactorNode } from "../../src/model/sizing/feature-tree.ts";
import { acceptSuggestion } from "../../src/service/inbox-service.ts";
import { getSizing, runSizing } from "../../src/service/sizing-service.ts";
import type { SizingResults, SizingView } from "../../src/service/sizing-service.ts";
import { addDriver } from "../../src/service/value-driver-service.ts";
import { openDatabase } from "../../src/storage/database.ts";
import { listSuggestions } from "../../src/storage/suggestions.ts";
import { runSizingWhatIf } from "./sizing-what-if.ts";
import type { SizingExplored } from "./sizing-what-if.ts";
import type { Wire } from "./wire.ts";

// Value sizing's live what-if (PRD 05, R5): the browser composes and runs
// the same case as the server, from the view it receives as JSON.

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-12-02";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "sizing-what-if-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
  // The demo's sizing cards, accepted: the case can run.
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
  for (const suggestion of listSuggestions(database, CASE, "pending")) {
    if (suggestion.payload.kind.startsWith("sizing-") || suggestion.payload.kind === "driver-evidence") {
      acceptOne(suggestion);
    }
  }
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function acceptOne(suggestion: Suggestion): void {
  acceptSuggestion(database, suggestion.id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
}

function wireView(): Wire<SizingView> {
  const parsed: Wire<SizingView> = JSON.parse(JSON.stringify(getSizing(database, PIX)));
  return parsed;
}

describe("value sizing's what-if in the browser", (): void => {
  it("gives exactly the server's results when nothing is typed", (): void => {
    const server: SizingResults = runSizing(database, PIX);
    const browser: Record<ScenarioName, FeatureOutcome> | null = runSizingWhatIf(wireView(), new Map());
    expect(browser).not.toBeNull();
    for (const name of ["pessimistic", "base", "optimistic"] as const) {
      expect(browser?.[name].paybackMonth).toBe(server.scenarios[name].paybackMonth);
      expect(browser?.[name].netImpactAtHorizon.toString()).toBe(server.scenarios[name].netImpactAtHorizon.toString());
    }
  });

  it("moves the result with a value being typed, without saving it", (): void => {
    const before: Record<ScenarioName, FeatureOutcome> | null = runSizingWhatIf(wireView(), new Map());
    const explored: SizingExplored = new Map([[goalFactorNode("monthlyRetention", "gain"), { pessimistic: "0.006", base: "0.014", optimistic: "0.02" }]]);
    const after: Record<ScenarioName, FeatureOutcome> | null = runSizingWhatIf(wireView(), explored);
    expect(after?.base.netImpactAtHorizon.greaterThan(before?.base.netImpactAtHorizon ?? 0)).toBe(true);
    expect(runSizing(database, PIX).scenarios.base.netImpactAtHorizon.toString()).toBe(before?.base.netImpactAtHorizon.toString());
  });

  it("can't run before the rollout", (): void => {
    const view: Wire<SizingView> = wireView();
    expect(runSizingWhatIf({ ...view, rollout: null }, new Map())).toBeNull();
  });
});
