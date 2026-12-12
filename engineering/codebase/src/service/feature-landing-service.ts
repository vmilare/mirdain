import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { PnlLine } from "../domain/pnl-lines.ts";
import type { Feature, User } from "../domain/portfolio.ts";
import type { LineTarget } from "../model/company/financials.ts";
import type { ProductLine } from "../model/company/statements.ts";
import { insertLanding, readLatestLanding } from "../storage/feature-landing.ts";
import type { StoredLanding } from "../storage/feature-landing.ts";
import { readLines } from "../storage/pnl-lines.ts";
import { readFeature } from "../storage/portfolio.ts";
import { ForbiddenError, NotFoundError, ValidationError } from "./errors.ts";

// Where a feature's money lands on its product's P&L (founder, 2026-12-04,
// "4B"): its revenue on gross revenue or one of the product's own revenue
// lines; its costs on cost to serve, acquisition or fixed costs, or one of
// the product's own lines of those types. Until the product team says
// otherwise: gross revenue and fixed costs, since most of a feature's
// costs are the team that builds and runs it.

export const COST_CATEGORIES: ProductLine[] = ["costToServe", "acquisitionCost", "fixedCosts"];

export const DEFAULT_REVENUE_LINE: LineTarget = { category: "grossRevenue", lineId: null };
export const DEFAULT_COST_LINE: LineTarget = { category: "fixedCosts", lineId: null };

export interface LandingOption {
  target: LineTarget;
  // The product's own line's name; null for the standard line of the type.
  name: string | null;
}

export interface FeatureLanding {
  revenueLine: LineTarget;
  costLine: LineTarget;
  // Null while the default stands.
  decided: { on: IsoDate; by: string } | null;
  options: { revenue: LandingOption[]; cost: LandingOption[] };
}

export interface LandingChoice {
  revenueLineId: string | null;
  costCategory: ProductLine;
  costLineId: string | null;
}

export function getLanding(database: DatabaseSync, featureId: string): FeatureLanding {
  const feature: Feature = requireFeature(database, featureId);
  const own: PnlLine[] = acceptedLinesOf(database, feature.productId);
  const targets: { revenueLine: LineTarget; costLine: LineTarget } = landingTargets(database, featureId);
  const stored: StoredLanding | null = readLatestLanding(database, featureId);
  return {
    revenueLine: targets.revenueLine,
    costLine: targets.costLine,
    decided: stored === null ? null : { on: stored.decidedOn, by: stored.decidedBy },
    options: { revenue: optionsFor(["grossRevenue"], own), cost: optionsFor(COST_CATEGORIES, own) },
  };
}

// What the pro forma uses: the newest choice, or the defaults. A choice
// that names a line no longer accepted falls back to its type's standard
// line, so a layer never lands on a line the statements don't show.
export function landingTargets(database: DatabaseSync, featureId: string): { revenueLine: LineTarget; costLine: LineTarget } {
  const stored: StoredLanding | null = readLatestLanding(database, featureId);
  const feature: Feature | null = readFeature(database, featureId);
  if (stored === null || feature === null) {
    return { revenueLine: DEFAULT_REVENUE_LINE, costLine: DEFAULT_COST_LINE };
  }
  const own: PnlLine[] = acceptedLinesOf(database, feature.productId);
  return {
    revenueLine: { category: "grossRevenue", lineId: stillAccepted(own, stored.revenueLineId, "grossRevenue") },
    costLine: { category: stored.costCategory, lineId: stillAccepted(own, stored.costLineId, stored.costCategory) },
  };
}

export function setLanding(database: DatabaseSync, featureId: string, choice: LandingChoice, by: User, today: IsoDate): FeatureLanding {
  if (by.role === "finance") {
    throw new ForbiddenError("The product team decides where a feature's money lands; Finance reads it");
  }
  const feature: Feature = requireFeature(database, featureId);
  const own: PnlLine[] = acceptedLinesOf(database, feature.productId);
  if (!COST_CATEGORIES.includes(choice.costCategory)) {
    throw new ValidationError("A feature's costs land on cost to serve, acquisition or fixed costs");
  }
  requireOwnLine(own, choice.revenueLineId, "grossRevenue");
  requireOwnLine(own, choice.costLineId, choice.costCategory);
  insertLanding(database, featureId, { revenueLineId: choice.revenueLineId, costCategory: choice.costCategory, costLineId: choice.costLineId, decidedOn: today, decidedBy: by.name });
  return getLanding(database, featureId);
}

function optionsFor(categories: ProductLine[], own: PnlLine[]): LandingOption[] {
  const options: LandingOption[] = [];
  for (const category of categories) {
    options.push({ target: { category: category, lineId: null }, name: null });
    for (const line of own) {
      if (line.category === category) {
        options.push({ target: { category: category, lineId: line.id }, name: line.name });
      }
    }
  }
  return options;
}

function stillAccepted(own: PnlLine[], lineId: string | null, category: ProductLine): string | null {
  if (lineId === null) {
    return null;
  }
  const found: PnlLine | undefined = own.find((line: PnlLine): boolean => line.id === lineId && line.category === category);
  return found === undefined ? null : found.id;
}

function requireOwnLine(own: PnlLine[], lineId: string | null, category: ProductLine): void {
  if (lineId !== null && stillAccepted(own, lineId, category) === null) {
    throw new ValidationError(`Line "${lineId}" isn't one of the product's accepted lines of that type`);
  }
}

function acceptedLinesOf(database: DatabaseSync, productId: string): PnlLine[] {
  return readLines(database).filter((line: PnlLine): boolean => line.productId === productId && line.status === "accepted");
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
