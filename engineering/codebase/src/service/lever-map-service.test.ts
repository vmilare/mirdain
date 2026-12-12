import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { LeverId } from "../domain/levers.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { acceptSuggestion, proposeSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { getLeverMap } from "./lever-map-service.ts";
import type { LeverMap, RankedLever } from "./lever-map-service.ts";
import { ConflictError, ValidationError } from "./errors.ts";

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-11-20";

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "lever-map-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function ids(map: LeverMap): LeverId[] {
  return map.ranked.map((item: RankedLever): LeverId => item.lever.id);
}

function accept(id: number): Suggestion {
  return acceptSuggestion(database, id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
}

describe("the lever map", (): void => {
  it("ranks every lever by the size of its change in the 36-month contribution, the ones after it last", (): void => {
    const map: LeverMap = getLeverMap(database, PIX);
    expect(map.ranked).toHaveLength(12);
    expect(map.result?.greaterThan(decimalFromString("2000000000"))).toBe(true);
    for (let index: number = 1; index < map.ranked.length; index++) {
      const before: RankedLever | undefined = map.ranked[index - 1];
      const now: RankedLever | undefined = map.ranked[index];
      expect(before?.swing.abs().greaterThanOrEqualTo(now?.swing.abs() ?? decimalFromString("0"))).toBe(true);
    }
    for (const item of map.ranked) {
      expect(item.swing.equals(item.resultAtHigh.minus(item.resultAtLow))).toBe(true);
    }
  });

  it("reads each lever on net profit too, and says which results it can move", (): void => {
    const map: LeverMap = getLeverMap(database, PIX);
    expect(map.netProfit?.lessThan(map.result ?? decimalFromString("0"))).toBe(true);
    for (const item of map.ranked) {
      expect(item.netProfitSwing.equals(item.netProfitAtHigh.minus(item.netProfitAtLow))).toBe(true);
      expect(item.inNetProfit).toBe(true);
    }
    const byId: Map<LeverId, RankedLever> = new Map<LeverId, RankedLever>();
    for (const item of map.ranked) {
      byId.set(item.lever.id, item);
    }
    expect(byId.get("fixedCostsPerMonth")).toMatchObject({ inContribution: false, effect: null, whenUp: "hurts" });
    expect(byId.get("incomeTaxRate")).toMatchObject({ inContribution: false, whenUp: "hurts" });
    expect(byId.get("fixedCostsPerMonth")?.swing.isZero()).toBe(true);
    expect(byId.get("revenueTaxRate")).toMatchObject({ inContribution: true, whenUp: "hurts" });
    expect(byId.get("interchangeRate")).toMatchObject({ inContribution: true, whenUp: "helps" });
  });

  it("adds each result up over the time frame the PM picks", (): void => {
    const year: LeverMap = getLeverMap(database, PIX, 12);
    const full: LeverMap = getLeverMap(database, PIX);
    expect([year.horizonMonths, full.horizonMonths]).toEqual([12, 36]);
    expect(year.result?.lessThan(full.result ?? decimalFromString("0"))).toBe(true);
    expect(year.netProfit?.lessThan(full.netProfit ?? decimalFromString("0"))).toBe(true);
    expect((): LeverMap => getLeverMap(database, PIX, 18)).toThrow(ValidationError);
  });

  it("shows a cost as a negative change", (): void => {
    const cost: RankedLever | undefined = getLeverMap(database, PIX).ranked.find((item: RankedLever): boolean => item.lever.id === "costToServePerUser");
    expect(cost?.swing.isNegative()).toBe(true);
  });

  it("puts retention first once a sourced benchmark widens its range", (): void => {
    const id: number = proposeSuggestion(
      database,
      CASE,
      { kind: "lever-range", lever: "monthlyRetention", low: decimalFromString("0.975"), high: decimalFromString("0.99"), source: "Digital accounts study (fictional)", date: "2025", why: "Monthly churn of 1–2.5% at Brazilian digital accounts" },
      "Claude (MCP)",
      TODAY,
    ).id;
    accept(id);
    const map: LeverMap = getLeverMap(database, PIX);
    expect(ids(map)[0]).toBe("monthlyRetention");
    expect(map.ranked[0]?.lever.range).toMatchObject({ origin: "benchmark", source: "Digital accounts study (fictional) (2025)", acceptedBy: "Ana Souza" });
  });

  it("highlights the levers the PM accepted the feature moves, and not the rejected ones", (): void => {
    const kept: number = proposeSuggestion(database, CASE, { kind: "lever-link", lever: "monthlyRetention", direction: "up", why: "Paying by chat keeps users" }, "Claude (MCP)", TODAY).id;
    const dropped: number = proposeSuggestion(database, CASE, { kind: "lever-link", lever: "cardSpendPerUser", direction: "up", why: "Not really" }, "Claude (MCP)", TODAY).id;
    accept(kept);
    rejectSuggestion(database, dropped, "Ana Souza", TODAY);
    const linked: RankedLever[] = getLeverMap(database, PIX).ranked.filter((item: RankedLever): boolean => item.link !== null);
    expect(linked.map((item: RankedLever): LeverId => item.lever.id)).toEqual(["monthlyRetention"]);
    expect(linked[0]?.link).toMatchObject({ why: "Paying by chat keeps users", acceptedBy: "Ana Souza" });
  });

  it("refuses a range upside down", (): void => {
    expect((): Suggestion =>
      proposeSuggestion(
        database,
        CASE,
        { kind: "lever-range", lever: "monthlyRetention", low: decimalFromString("0.99"), high: decimalFromString("0.97"), source: "x", date: "2025", why: "x" },
        "Claude (MCP)",
        TODAY,
      ),
    ).toThrow(ValidationError);
  });

  it("can't run for a product whose figures miss levers", (): void => {
    // Partner credit has no revenue drivers: put a feature on it.
    database.prepare("INSERT INTO initiatives (id, name, question, template, horizon_months, launch_month, target_payback_month, created_on) VALUES ('c2', 'x', 'x', 'retention', 36, 4, 24, '2026-11-01')").run();
    database.prepare("INSERT INTO features (id, product_id, initiative_id, name, description, created_on, created_by) VALUES ('f2', 'partner-credit', 'c2', 'x', '', '2026-11-01', 'Ana Souza')").run();
    const map: LeverMap = getLeverMap(database, "f2");
    expect(map.result).toBeNull();
    expect(map.ranked).toEqual([]);
    expect(map.missing).toContain("averageBalancePerUser");
  });
});

describe("lever proposals", (): void => {
  it("need a feature behind the case", (): void => {
    database.prepare("INSERT INTO initiatives (id, name, question, template, horizon_months, launch_month, target_payback_month, created_on) VALUES ('alone', 'x', 'x', 'retention', 36, 4, 24, '2026-11-01')").run();
    expect((): Suggestion => proposeSuggestion(database, "alone", { kind: "lever-link", lever: "monthlyRetention", direction: "up", why: "x" }, "Claude (MCP)", TODAY)).toThrow(ConflictError);
  });
});
