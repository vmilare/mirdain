import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { MetricInput, MetricKey } from "../domain/portfolio.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "./database.ts";
import { insertProduct } from "./portfolio.ts";
import { appendMetricInput, readCurrentMetricInputs } from "./product-metrics.ts";

function databaseWithProduct(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  insertProduct(database, {
    id: "digital-account",
    name: "Digital account",
    description: "",
    kind: "existing",
    createdOn: "2026-10-20",
    createdBy: "Carla Mendes",
  });
  return database;
}

function input(month: string, key: MetricKey, value: string, enteredOn: string): MetricInput {
  return {
    productId: "digital-account",
    month: month,
    key: key,
    value: decimalFromString(value),
    source: "Operating figures",
    enteredOn: enteredOn,
    enteredBy: "Carla Mendes",
  };
}

// "2026-10 nps 42": easy to compare in a test.
function summary(inputs: MetricInput[]): string[] {
  return inputs.map((item: MetricInput): string => `${item.month} ${item.key} ${item.value.toString()}`);
}

describe("product metric inputs", (): void => {
  it("reads back the exact digits, as text", (): void => {
    const database: DatabaseSync = databaseWithProduct();
    appendMetricInput(database, input("2026-10", "revenue", "12600000.10", "2026-11-01"));

    expect(summary(readCurrentMetricInputs(database, "digital-account"))).toEqual(["2026-10 revenue 12600000.1"]);
  });

  it("orders by month, then by key", (): void => {
    const database: DatabaseSync = databaseWithProduct();
    appendMetricInput(database, input("2026-10", "nps", "42", "2026-11-01"));
    appendMetricInput(database, input("2026-09", "revenue", "12000000", "2026-11-01"));
    appendMetricInput(database, input("2026-10", "newUsers", "61000", "2026-11-01"));

    expect(summary(readCurrentMetricInputs(database, "digital-account"))).toEqual([
      "2026-09 revenue 12000000",
      "2026-10 newUsers 61000",
      "2026-10 nps 42",
    ]);
  });

  it("keeps a correction as a new row, and the newest is current", (): void => {
    const database: DatabaseSync = databaseWithProduct();
    appendMetricInput(database, input("2026-10", "nps", "42", "2026-11-01"));
    appendMetricInput(database, input("2026-10", "nps", "44", "2026-11-05"));

    expect(summary(readCurrentMetricInputs(database, "digital-account"))).toEqual(["2026-10 nps 44"]);
    expect(database.prepare("SELECT count(*) AS count FROM product_metric_inputs").get()).toEqual({ count: 2 });
  });

  it("returns nothing for a product without figures", (): void => {
    expect(readCurrentMetricInputs(databaseWithProduct(), "partner-credit")).toEqual([]);
  });
});
