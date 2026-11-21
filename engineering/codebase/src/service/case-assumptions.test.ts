import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { Assumption, AssumptionKey } from "../domain/assumption.ts";
import { originOf } from "../domain/case-sources.ts";
import type { CaseNumberOrigin } from "../domain/case-sources.ts";
import type { Lever } from "../domain/levers.ts";
import { RETENTION_ASSUMPTION_KEYS } from "../ledger/retention-template.ts";
import { decimalFromString } from "../model/decimal.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { openDatabase } from "../storage/database.ts";
import { appendMetricInput } from "../storage/product-metrics.ts";
import { readCaseAssumptions } from "./case-assumptions.ts";
import { changeAssumption, runCase } from "./case-service.ts";
import { ConflictError } from "./errors.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { proposeSuggestion } from "./inbox-service.ts";
import { getProductLevers } from "./lever-service.ts";

const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-11-20";

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "case-assumptions-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function assumptionOf(key: AssumptionKey): Assumption | undefined {
  return readCaseAssumptions(database, CASE).find((item: Assumption): boolean => item.key === key);
}

function leverValue(id: Lever["id"]): string {
  const lever: Lever | undefined = getProductLevers(database, "digital-account").levers.find((item: Lever): boolean => item.id === id);
  return lever?.value.toString() ?? "";
}

describe("a feature's case (PRD 05: one source for every number)", (): void => {
  it("reads the business numbers from the product's levers, the same in every scenario", (): void => {
    const interchange: Assumption | undefined = assumptionOf("interchangeRate");
    expect(interchange?.current.source).toBe("lever map");
    expect(interchange?.current.values.base.toString()).toBe(leverValue("interchangeRate"));
    expect(interchange?.current.values.pessimistic.toString()).toBe(leverValue("interchangeRate"));
    expect(interchange?.current.values.optimistic.toString()).toBe(leverValue("interchangeRate"));
    expect(assumptionOf("baselineMonthlyRetention")?.current.values.base.toString()).toBe(leverValue("monthlyRetention"));
    expect(assumptionOf("activeCustomersAtStart")?.current.values.base.toString()).toBe("4000000");
  });

  it("keeps the feature's own assumptions as stored", (): void => {
    expect(assumptionOf("chatbotPixAdoption")?.current.source).toBe("manual");
  });

  it("still pays back in month 16 in the base scenario", (): void => {
    expect(runCase(database, CASE).scenarios.base.paybackMonth).toBe(16);
  });

  it("follows the lever when the product's figure changes", (): void => {
    appendMetricInput(database, {
      productId: "digital-account",
      month: "2026-10",
      key: "interchangeRate",
      value: decimalFromString("0.0065"),
      source: "Card processor report, corrected",
      enteredOn: TODAY,
      enteredBy: "Rafael Costa",
    });
    expect(assumptionOf("interchangeRate")?.current.values.base.toString()).toBe("0.0065");
  });

  it("refuses to change a business number, by hand or by proposal, and says where to change it", (): void => {
    const change: Parameters<typeof changeAssumption>[3] = {
      customer: "",
      need: "",
      values: { pessimistic: decimalFromString("0.006"), base: decimalFromString("0.0065"), optimistic: decimalFromString("0.007") },
      confidence: "low",
      owner: "Ana Souza",
      reason: "Test",
      source: "manual",
    };
    expect((): unknown => changeAssumption(database, CASE, "interchangeRate", change, "Ana Souza", TODAY)).toThrow(/lever map/);
    expect((): unknown =>
      proposeSuggestion(
        database,
        CASE,
        { kind: "assumption-values", key: "interchangeRate", customer: "", need: "", values: change.values, confidence: "low", rationale: "Lower", source: "Card processor", date: "2026" },
        "Claude (MCP)",
        TODAY,
      ),
    ).toThrow(ConflictError);
  });
});

describe("a case with no feature", (): void => {
  it("keeps every number it stored", (): void => {
    const plain: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const interchange: Assumption | undefined = readCaseAssumptions(plain, TEST_INITIATIVE_ID).find(
      (item: Assumption): boolean => item.key === "interchangeRate",
    );
    expect(interchange?.current.source).toBe("manual");
  });
});

describe("where each number of a case comes from", (): void => {
  it("is the lever map or the feature's bet, for every key exactly once", (): void => {
    const lever: AssumptionKey[] = [];
    const feature: AssumptionKey[] = [];
    for (const key of RETENTION_ASSUMPTION_KEYS) {
      const origin: CaseNumberOrigin = originOf(key);
      if (origin.kind === "lever-map") {
        lever.push(key);
      } else {
        feature.push(key);
      }
    }
    expect(lever).toHaveLength(8);
    expect(feature).toHaveLength(10);
  });

  it("puts the feature's assumptions under the lever they move, or the investment", (): void => {
    expect(originOf("retentionGainAmongFeatureUsers")).toEqual({ kind: "feature", lever: "monthlyRetention" });
    expect(originOf("aiCostPerConversation")).toEqual({ kind: "feature", lever: "costToServePerUser" });
    expect(originOf("squadMonthlyCost")).toEqual({ kind: "feature", lever: null });
    expect(originOf("interchangeRate")).toEqual({ kind: "lever-map", source: "interchangeRate" });
  });
});
