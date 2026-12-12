import type { DatabaseSync } from "node:sqlite";
import type { PnlLine } from "../domain/pnl-lines.ts";
import type { Product } from "../domain/portfolio.ts";
import { aggregatePeriod, periodsOf } from "../model/company/financials.ts";
import type { FinancialMonth, FinancialPeriod, LineDetail, Period, ProductValues } from "../model/company/financials.ts";
import { ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { listProducts, readProduct } from "../storage/portfolio.ts";
import type { FeatureLayer } from "../model/company/pro-forma.ts";
import { readLines } from "../storage/pnl-lines.ts";
import { companyProjection, forecastCases, layerOf, projectWith } from "./company-financials-service.ts";
import type { CompanyProjection } from "./company-financials-service.ts";
import { getFeatureOverview } from "./feature-overview-service.ts";
import { getPortfolio } from "./portfolio-service.ts";
import type { FeatureSummary, Portfolio, ProductSummary } from "./portfolio-service.ts";
import type { FeatureOverview, ProductFeatures } from "./feature-overview-service.ts";

// Products › All products and each product's page (founder, 2026-12-04):
// the same control the product team has over features, now per product.
// A product sold today shows its own P&L (its last twelve months from the
// statements, and the pro forma's next three years without any feature),
// its own lines, and its features in analysis and analyzed. Every number
// comes from the model: the statements' months, the pro forma, the
// features' frozen cases.

export interface ProductCard {
  product: Product;
  // The latest twelve months of figures; null before any statements, and
  // for a product not sold yet.
  lastTwelveMonths: { netRevenue: Decimal; contribution: Decimal; toMonth: string } | null;
  features: { inAnalysis: number; analyzed: number; inForecast: number };
  // The base case of the features in the company forecast, over 36 months.
  forecastNetProfit: Decimal;
  lines: { accepted: number; proposed: number };
  // A product not sold yet: its launch case (its first feature), with the
  // step it has reached. Null for a product sold today.
  launch: FeatureSummary | null;
}

export interface ProductsOverview {
  // Sold today.
  existing: ProductCard[];
  // Not sold yet (PRD 08), still on their journey.
  hypothetical: ProductCard[];
}

export function getProductsOverview(database: DatabaseSync): ProductsOverview {
  const projection: CompanyProjection | null = companyProjection(database);
  const latest: FinancialPeriod | null = latestTwelveMonths(projection);
  const features: FeatureOverview = getFeatureOverview(database);
  const lines: PnlLine[] = readLines(database);
  const existing: ProductCard[] = [];
  const hypothetical: ProductCard[] = [];
  const portfolio: Portfolio = getPortfolio(database);
  for (const product of listProducts(database)) {
    const card: ProductCard = cardOf(product, latest, features, lines);
    if (product.kind === "hypothetical") {
      card.launch = launchOf(portfolio, product.id);
    }
    if (product.kind === "existing") {
      existing.push(card);
    } else {
      hypothetical.push(card);
    }
  }
  return { existing: existing, hypothetical: hypothetical };
}

function latestTwelveMonths(projection: CompanyProjection | null): FinancialPeriod | null {
  if (projection === null) {
    return null;
  }
  const periods: FinancialPeriod[] = periodsFrom(projection.actuals);
  return periods[periods.length - 1] ?? null;
}

function cardOf(product: Product, latest: FinancialPeriod | null, overview: FeatureOverview, lines: PnlLine[]): ProductCard {
  const own: ProductFeatures | undefined = overview.products.find((item: ProductFeatures): boolean => item.product.id === product.id);
  let inForecast: number = 0;
  for (const feature of own?.analyzed ?? []) {
    if (feature.inForecast !== null) {
      inForecast += 1;
    }
  }
  const values: ProductValues | undefined = latest?.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === product.id)?.lines;
  const toMonth: string | undefined = latest?.period.months[latest.period.months.length - 1];
  return {
    product: product,
    lastTwelveMonths:
      values === undefined || toMonth === undefined ? null : { netRevenue: values.netRevenue ?? ZERO, contribution: values.contribution ?? ZERO, toMonth: toMonth },
    features: { inAnalysis: own?.inAnalysis.length ?? 0, analyzed: own?.analyzed.length ?? 0, inForecast: inForecast },
    forecastNetProfit: own?.forecastNetProfit ?? ZERO,
    lines: {
      accepted: countLines(lines, product.id, "accepted"),
      proposed: countLines(lines, product.id, "proposed"),
    },
    launch: null,
  };
}

// The first feature of a product not sold yet is its launch case.
function launchOf(portfolio: Portfolio, productId: string): FeatureSummary | null {
  const summary: ProductSummary | undefined = portfolio.products.find((item: ProductSummary): boolean => item.product.id === productId);
  return summary?.features[0] ?? null;
}

function countLines(lines: PnlLine[], productId: string, status: PnlLine["status"]): number {
  let count: number = 0;
  for (const line of lines) {
    if (line.productId === productId && line.status === status) {
      count += 1;
    }
  }
  return count;
}

// ---------- One product's P&L ----------

export interface ProductPnlColumn {
  period: Period;
  projected: boolean;
  lines: ProductValues;
  details: LineDetail[];
}

export interface ProductPnl {
  // Twelve-month blocks counted back from the pro forma's last month: the
  // statements' last two, then the pro forma's three years without any
  // feature. Empty before any statements.
  columns: ProductPnlColumn[];
  // The product's accepted own lines, each shown under its type.
  ownLines: PnlLine[];
}

export function getProductPnl(database: DatabaseSync, productId: string): ProductPnl {
  const ownLines: PnlLine[] = readLines(database).filter((line: PnlLine): boolean => line.productId === productId && line.status === "accepted");
  const projection: CompanyProjection | null = companyProjection(database);
  if (projection === null) {
    return { columns: [], ownLines: ownLines };
  }
  const columns: ProductPnlColumn[] = [];
  // A product not sold yet (PRD 08): its P&L is its cases in the company
  // forecast, in their base scenario, on the projected years only.
  const product: Product | null = readProduct(database, productId);
  const months: FinancialMonth[] = product !== null && product.kind === "hypothetical" ? projectWith(projection, forecastLayers(database, productId)) : projection.actuals.concat(projection.baseline);
  for (const period of periodsFrom(months)) {
    const product: FinancialPeriod["products"][number] | undefined = period.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === productId);
    if (product !== undefined) {
      columns.push({ period: period.period, projected: period.projected, lines: product.lines, details: product.details });
    }
  }
  return { columns: columns, ownLines: ownLines };
}

function periodsFrom(months: FinancialMonth[]): FinancialPeriod[] {
  const periods: Period[] = periodsOf(
    months.map((month: FinancialMonth): string => month.month),
    "ltm",
  );
  return periods.map((period: Period): FinancialPeriod => aggregatePeriod(months, period));
}

// The product's cases in the company forecast, base scenario.
function forecastLayers(database: DatabaseSync, productId: string): FeatureLayer[] {
  const layers: FeatureLayer[] = [];
  for (const found of forecastCases(database)) {
    if (found.feature.productId === productId) {
      layers.push(layerOf(found, "base"));
    }
  }
  return layers;
}
