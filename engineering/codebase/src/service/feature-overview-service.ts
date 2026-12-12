import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { Feature, Product } from "../domain/portfolio.ts";
import type { Wire } from "../io/wire.ts";
import { decimalFromString, sumDecimals } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { FeatureOutcome } from "../model/sizing/feature-case.ts";
import { readPitchVersions } from "../storage/pitch.ts";
import type { StoredPitchVersion } from "../storage/pitch.ts";
import { forecastVersion } from "./forecast-service.ts";
import type { PitchContent } from "./pitch-service.ts";
import { getPortfolio } from "./portfolio-service.ts";
import type { FeatureSummary, Portfolio, ProductSummary } from "./portfolio-service.ts";

// Features › All features in two blocks (founder, 2026-12-04), each
// grouped by product. In analysis: no pitch frozen yet, still on its
// journey. Analyzed: a pitch version is frozen, so the case is settled:
// its base-case numbers come from the newest frozen version, and it says
// whether the feature is in the company forecast. Per product, the model
// adds up the analyzed features' base cases, and those in the forecast.

export interface AnalyzedFeature {
  feature: Feature;
  version: number;
  frozenOn: IsoDate;
  frozenBy: string;
  // The base scenario of the newest frozen version; null if that version
  // couldn't run (it always could: freezing needs a case that runs).
  netProfitChange: Decimal | null;
  paybackMonth: number | null;
  // The version in the forecast, which can be older than `version`; null
  // when the feature isn't in the forecast.
  inForecast: number | null;
}

export interface ProductFeatures {
  product: Product;
  inAnalysis: FeatureSummary[];
  analyzed: AnalyzedFeature[];
  // Over 36 months, base scenario: every analyzed feature, and only those
  // in the forecast (each with the version it joined with).
  analyzedNetProfit: Decimal;
  forecastNetProfit: Decimal;
}

export interface FeatureOverview {
  products: ProductFeatures[];
}

export function getFeatureOverview(database: DatabaseSync): FeatureOverview {
  const portfolio: Portfolio = getPortfolio(database);
  const products: ProductFeatures[] = [];
  for (const summary of portfolio.products) {
    products.push(productFeatures(database, summary));
  }
  return { products: products };
}

function productFeatures(database: DatabaseSync, summary: ProductSummary): ProductFeatures {
  const inAnalysis: FeatureSummary[] = [];
  const analyzed: AnalyzedFeature[] = [];
  const forecastProfits: Decimal[] = [];
  for (const item of summary.features) {
    const versions: StoredPitchVersion[] = readPitchVersions(database, item.feature.id);
    const newest: StoredPitchVersion | undefined = versions[versions.length - 1];
    if (newest === undefined) {
      inAnalysis.push(item);
      continue;
    }
    const inForecast: number | null = forecastVersion(database, item.feature.id);
    analyzed.push(analyzedFeature(item.feature, newest, inForecast));
    const forecastProfit: Decimal | null = forecastNetProfit(versions, inForecast);
    if (forecastProfit !== null) {
      forecastProfits.push(forecastProfit);
    }
  }
  const analyzedProfits: Decimal[] = [];
  for (const item of analyzed) {
    if (item.netProfitChange !== null) {
      analyzedProfits.push(item.netProfitChange);
    }
  }
  return {
    product: summary.product,
    inAnalysis: inAnalysis,
    analyzed: analyzed,
    analyzedNetProfit: sumDecimals(analyzedProfits),
    forecastNetProfit: sumDecimals(forecastProfits),
  };
}

function analyzedFeature(feature: Feature, newest: StoredPitchVersion, inForecast: number | null): AnalyzedFeature {
  const base: BaseCase | null = baseCaseOf(newest);
  return {
    feature: feature,
    version: newest.version,
    frozenOn: newest.frozenOn,
    frozenBy: newest.frozenBy,
    netProfitChange: base === null ? null : base.netProfitChange,
    paybackMonth: base === null ? null : base.paybackMonth,
    inForecast: inForecast,
  };
}

// The forecast's own version, which may be older than the newest.
function forecastNetProfit(versions: StoredPitchVersion[], inForecast: number | null): Decimal | null {
  if (inForecast === null) {
    return null;
  }
  const stored: StoredPitchVersion | undefined = versions.find((item: StoredPitchVersion): boolean => item.version === inForecast);
  if (stored === undefined) {
    return null;
  }
  return baseCaseOf(stored)?.netProfitChange ?? null;
}

interface BaseCase {
  netProfitChange: Decimal;
  paybackMonth: number | null;
}

// A frozen version is our own JSON, written by freezePitch from a checked
// case, so it's read as that shape (as pitch-service.ts does).
function baseCaseOf(stored: StoredPitchVersion): BaseCase | null {
  const content: Wire<PitchContent> = JSON.parse(stored.content);
  if (content.results === null) {
    return null;
  }
  const base: Wire<FeatureOutcome> = content.results.scenarios.base;
  return { netProfitChange: decimalFromString(base.netImpactAtHorizon), paybackMonth: base.paybackMonth };
}
