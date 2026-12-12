import type { DatabaseSync } from "node:sqlite";
import type { IsoMonth, MetricKey } from "../domain/portfolio.ts";
import { testInitiative } from "../ledger/fixtures.ts";
import { RETENTION_ASSUMPTION_KEYS } from "../ledger/retention-template.ts";
import { ONE } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { RetentionCaseInputs } from "../model/retention-case.ts";
import { openDatabase } from "../storage/database.ts";
import { insertFeature, insertProduct } from "../storage/portfolio.ts";
import { appendMetricInput } from "../storage/product-metrics.ts";
import { changeAssumption, createInitiative } from "./case-service.ts";

// Test helpers: a fresh database with a complete case in it.

export const TEST_INITIATIVE_ID: string = "taruma-pix-chatbot";

export function databaseWithCase(inputs: RetentionCaseInputs): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  createInitiative(database, testInitiative());
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    changeAssumption(
      database,
      TEST_INITIATIVE_ID,
      key,
      {
        customer: "Active account holders",
        need: "Send a Pix without hunting through menus",
        values: { pessimistic: inputs[key], base: inputs[key], optimistic: inputs[key] },
        confidence: "medium",
        owner: "Ana (PM)",
        reason: "First estimate",
        source: "manual",
      },
      "Ana (PM)",
      "2026-10-29",
    );
  }
  return database;
}

// The case above, owned by the feature "pix" of the product
// "digital-account", whose figures give exactly the case's business numbers
// (PRD 05: a feature's case reads them from its product's levers). Three
// months: retention 98.53% then 98.5%, so today's is 98.5% and its trend
// −0.03 points a month; 4 million active users throughout.
export function attachToProductWithFigures(database: DatabaseSync, inputs: RetentionCaseInputs): void {
  insertProduct(database, {
    id: "digital-account",
    name: "Digital account",
    description: "",
    kind: "existing",
    createdOn: "2026-10-20",
    createdBy: "Rafael Costa",
  });
  insertFeature(database, {
    id: "pix",
    productId: "digital-account",
    initiativeId: TEST_INITIATIVE_ID,
    name: "Pix",
    description: "",
    createdOn: "2026-10-20",
    createdBy: "Ana Souza",
  });
  const active: Decimal = inputs.activeCustomersAtStart;
  const today: Decimal = inputs.baselineMonthlyRetention;
  const before: Decimal = today.minus(inputs.baselineRetentionTrendPerMonth);
  const months: [IsoMonth, Decimal | null][] = [
    ["2026-08", null],
    ["2026-09", active.times(ONE.minus(before))],
    ["2026-10", active.times(ONE.minus(today))],
  ];
  for (const [month, churned] of months) {
    figure(database, month, "activeUsers", active);
    if (churned !== null) {
      figure(database, month, "churnedUsers", churned);
    }
  }
  figure(database, "2026-10", "averageBalance", inputs.averageBalancePerCustomer);
  figure(database, "2026-10", "yieldKept", inputs.monthlyYieldKeptOnBalances);
  figure(database, "2026-10", "cardSpend", inputs.monthlyCardSpendPerCustomer);
  figure(database, "2026-10", "interchangeRate", inputs.interchangeRate);
}

function figure(database: DatabaseSync, month: IsoMonth, key: MetricKey, value: Decimal): void {
  appendMetricInput(database, {
    productId: "digital-account",
    month: month,
    key: key,
    value: value,
    source: "Test figures",
    enteredOn: "2026-11-01",
    enteredBy: "Rafael Costa",
  });
}
