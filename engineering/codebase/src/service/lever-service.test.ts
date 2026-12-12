import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { Lever, LeverId } from "../domain/levers.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { appendLeverRange } from "../storage/lever-ranges.ts";
import { getProductLevers, rangeFor } from "./lever-service.ts";
import type { ProductLevers } from "./lever-service.ts";

function d(text: string): Decimal {
  return decimalFromString(text);
}

function leverOf(set: ProductLevers, id: LeverId): Lever {
  const found: Lever | undefined = set.levers.find((lever: Lever): boolean => lever.id === id);
  if (found === undefined) {
    throw new Error(`No lever ${id}`);
  }
  return found;
}

// Close enough for values computed by division (retention, cost per user).
function near(value: Decimal, expected: string): boolean {
  return value.minus(d(expected)).abs().lessThan(d("0.0001"));
}

describe("Tarumã's digital account (demo data)", async (): Promise<void> => {
  const folder: string = mkdtempSync(join(tmpdir(), "levers-"));
  const path: string = join(folder, "demo.sqlite");
  await loadDemo(path, join(folder, "baseline.xlsx"), { fallback: false });
  const database: DatabaseSync = openDatabase(path);
  const account: ProductLevers = getProductLevers(database, "digital-account");
  const credit: ProductLevers = getProductLevers(database, "partner-credit");
  appendLeverRange(database, "digital-account", {
    lever: "monthlyRetention",
    origin: "benchmark",
    low: d("0.980"),
    high: d("0.990"),
    source: "Central Bank digital accounts survey, 2026",
    acceptedOn: "2026-11-20",
    acceptedBy: "Ana Souza",
  });
  const withBenchmark: ProductLevers = getProductLevers(database, "digital-account");
  database.close();
  rmSync(folder, { recursive: true });

  it("starts from October's 4.0M customers, a fact and not a lever", (): void => {
    expect(account.startingUsers?.toString()).toBe("4000000");
    expect(account.startingUsersAsOf).toBe("2026-10");
    expect(account.levers.map((lever: Lever): LeverId => lever.id)).not.toContain("activeUsersAtStart");
  });

  it("reads each lever's value today from the figures, as the case uses them", (): void => {
    expect(near(leverOf(account, "monthlyRetention").value, "0.985")).toBe(true);
    expect(leverOf(account, "newUsersPerMonth").value.toString()).toBe("101000");
    expect(leverOf(account, "averageBalancePerUser").value.toString()).toBe("2000");
    expect(leverOf(account, "monthlyYieldKeptOnBalances").value.toString()).toBe("0.007");
    expect(leverOf(account, "cardSpendPerUser").value.toString()).toBe("1200");
    expect(leverOf(account, "customerAcquisitionCost").value.toString()).toBe("53");
    expect(near(leverOf(account, "costToServePerUser").value, "4.8")).toBe(true);
    expect(near(leverOf(account, "retentionTrendPerMonth").value, "-0.0003")).toBe(true);
  });

  it("labels each lever company, domain or market, with source, owner and confidence", (): void => {
    expect(leverOf(account, "monthlyRetention")).toMatchObject({
      label: "company",
      owner: "Rafael Costa",
      confidence: "high",
      asOf: "2026-10",
      source: "Tarumã operating figures (fictional), 2026-10",
    });
    expect(leverOf(account, "monthlyYieldKeptOnBalances").label).toBe("market");
    expect(leverOf(account, "revenueTaxRate")).toMatchObject({ label: "domain", owner: "Standard template", asOf: null });
  });

  it("ranges retention over its history when no benchmark was accepted", (): void => {
    const range: Lever["range"] = leverOf(account, "monthlyRetention").range;
    expect(range.origin).toBe("history");
    expect(near(range.low, "0.985")).toBe(true);
    expect(near(range.high, "0.988")).toBe(true);
    expect(range.source).toBe("Tarumã operating figures (fictional), 2025-12 to 2026-10");
  });

  it("falls back to ±10%, unsourced, when the history never moved", (): void => {
    const range: Lever["range"] = leverOf(account, "interchangeRate").range;
    expect(range).toMatchObject({ origin: "default", source: "", confidence: "low" });
    expect(range.low.toString()).toBe("0.0063");
    expect(range.high.toString()).toBe("0.0077");
  });

  it("uses a benchmark the PM accepted, before anything else", (): void => {
    expect(leverOf(withBenchmark, "monthlyRetention").range).toMatchObject({
      origin: "benchmark",
      source: "Central Bank digital accounts survey, 2026",
      acceptedBy: "Ana Souza",
    });
  });

  it("says which levers a product's figures can't give yet", (): void => {
    expect(credit.missing).toEqual(["averageBalancePerUser", "monthlyYieldKeptOnBalances", "cardSpendPerUser", "interchangeRate"]);
    expect(account.missing).toEqual([]);
    expect(account.profileSigned).toBe(false);
  });
});

describe("the default range", (): void => {
  it("stays between 0 and 1 for a fraction", (): void => {
    const range: Lever["range"] = rangeFor(d("0.95"), [], null, true);
    expect(range.low.toString()).toBe("0.855");
    expect(range.high.toString()).toBe("1");
  });
});
