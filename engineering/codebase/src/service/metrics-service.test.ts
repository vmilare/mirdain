import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { MetricKey, User } from "../domain/portfolio.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { appendMetricInput } from "../storage/product-metrics.ts";
import { NotFoundError } from "./errors.ts";
import { getProductMetrics } from "./metrics-service.ts";
import type { MetricCard, MetricCardName, ProductMetrics } from "./metrics-service.ts";
import { addProduct } from "./portfolio-service.ts";

const CARLA: User = {
  id: "carla-mendes",
  name: "Carla Mendes",
  role: "finance",
  addedOn: "2026-10-20",
  addedBy: "Carla Mendes",
  removedOn: null,
  removedBy: null,
};

// The figures the product page's cards use; the revenue drivers (PRD 04)
// aren't needed here.
type CardFigure = Exclude<MetricKey, "averageBalance" | "yieldKept" | "cardSpend" | "interchangeRate">;

// Digital account, September and October 2026 (the demo's figures).
const SEPTEMBER: Record<CardFigure, string> = {
  activeUsers: "1495275",
  newUsers: "61000",
  churnedUsers: "36776",
  revenue: "12431602.60",
  costToServe: "4746121.60",
  acquisitionSpend: "3294000",
  nps: "47",
};
const OCTOBER: Record<CardFigure, string> = {
  activeUsers: "1521893",
  newUsers: "64000",
  churnedUsers: "37382",
  revenue: "12672105.60",
  costToServe: "4827468.80",
  acquisitionSpend: "3392000",
  nps: "48",
};

function databaseWith(months: [string, Partial<Record<MetricKey, string>>][]): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, CARLA, "2026-10-20");
  for (const [month, figures] of months) {
    for (const [key, value] of Object.entries(figures)) {
      appendMetricInput(database, {
        productId: "digital-account",
        month: month,
        key: key as MetricKey,
        value: decimalFromString(value),
        source: `Operating figures, ${month}`,
        enteredOn: "2026-11-05",
        enteredBy: "Carla Mendes",
      });
    }
  }
  return database;
}

function card(metrics: ProductMetrics, name: MetricCardName): MetricCard {
  const found: MetricCard | undefined = metrics.cards.find((item: MetricCard): boolean => item.name === name);
  if (found === undefined) {
    throw new Error(`No card ${name}`);
  }
  return found;
}

describe("getProductMetrics", (): void => {
  const metrics: ProductMetrics = getProductMetrics(
    databaseWith([
      ["2026-09", SEPTEMBER],
      ["2026-10", OCTOBER],
    ]),
    "digital-account",
  );

  it("uses the latest month", (): void => {
    expect(metrics.month).toBe("2026-10");
    expect(metrics.cards.map((item: MetricCard): string => item.name)).toEqual(["newUsers", "churnedUsers", "nps", "revenuePerUser", "ltv", "cac"]);
  });

  it("shows entered figures with their source", (): void => {
    expect(card(metrics, "nps")).toMatchObject({ kind: "entered", source: "Operating figures, 2026-10", missing: [] });
    expect(card(metrics, "nps").value?.toString()).toBe("48");
  });

  it("computes revenue per user, LTV and CAC through the model, with what they used", (): void => {
    expect(card(metrics, "revenuePerUser").value?.toString()).toBe("8.4");
    expect(card(metrics, "cac").value?.toString()).toBe("53");
    const ltv: MetricCard = card(metrics, "ltv");
    // Margin R$ 5.20 at 97.5% retention, 1.2% a month, 36 months; checked
    // independently in Python (decimal, 40 digits): 105.0177…
    expect(ltv.value?.toDecimalPlaces(2).toString()).toBe("105.02");
    expect(ltv.details.map((detail: { name: string }): string => detail.name)).toEqual([
      "revenue",
      "costToServe",
      "churnedUsers",
      "activeAtStart",
      "activeUsers",
      "margin",
      "retention",
      "discountRate",
      "horizonMonths",
    ]);
  });

  it("shows a gap instead of a number when an input is missing", (): void => {
    const noSpend: ProductMetrics = getProductMetrics(
      databaseWith([
        ["2026-09", SEPTEMBER],
        ["2026-10", { activeUsers: "1521893", newUsers: "64000", churnedUsers: "37382", revenue: "12672105.60" }],
      ]),
      "digital-account",
    );

    expect(card(noSpend, "cac")).toMatchObject({ value: null, missing: ["acquisitionSpend"] });
    expect(card(noSpend, "nps")).toMatchObject({ value: null, missing: ["nps"] });
    expect(card(noSpend, "ltv")).toMatchObject({ value: null, missing: ["costToServe"] });
  });

  it("needs last month for the base at the start of this one", (): void => {
    const oneMonth: ProductMetrics = getProductMetrics(databaseWith([["2026-10", OCTOBER]]), "digital-account");

    expect(card(oneMonth, "revenuePerUser")).toMatchObject({ value: null, missing: ["activeAtStart"] });
    expect(card(oneMonth, "cac").value?.toString()).toBe("53");
  });

  it("says why when the model refuses the figures", (): void => {
    const noNewUsers: ProductMetrics = getProductMetrics(databaseWith([["2026-10", { ...OCTOBER, newUsers: "0" }]]), "digital-account");

    expect(card(noNewUsers, "cac")).toMatchObject({ value: null, problem: expect.stringContaining("new user") });
  });

  it("has no month and no cards without figures, and 404 for an unknown product", (): void => {
    expect(getProductMetrics(databaseWith([]), "digital-account")).toEqual({ month: null, cards: [] });
    expect((): ProductMetrics => getProductMetrics(databaseWith([]), "nope")).toThrow(NotFoundError);
  });
});
