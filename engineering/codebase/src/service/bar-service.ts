import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { BarEstimate, BarInForce, CompanyBar, FeatureBar } from "../domain/bar.ts";
import type { Initiative } from "../domain/initiative.ts";
import type { Feature, HeadOfProductUser, User } from "../domain/portfolio.ts";
import { appendBarEstimate, appendCompanyBar, readBarEstimate, readCompanyBar } from "../storage/bar.ts";
import { readInitiative } from "../storage/initiatives.ts";
import { readFeature, readFeatureByInitiative } from "../storage/portfolio.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { requireHeadOfProduct } from "./user-service.ts";

// The bar every feature is judged against (PRD 03, R10, as revised on
// 2026-11-18): the Head of Product enters the company's bar; every feature's
// case is judged against it. No exceptions and no approvals: if a case misses
// the bar, the PM says why it's still worth doing, in the brief.

// Every case runs 36 months (DEFAULT_CASE_SETTINGS in portfolio-service.ts;
// a test keeps the two equal). A bar past the case's last month couldn't be
// tested, so it's refused when it's set.
export const MAX_BAR_MONTHS: number = 36;

// ---- The company bar (the Head of Product) ----

export function getCompanyBar(database: DatabaseSync): CompanyBar | null {
  return readCompanyBar(database);
}

export function setCompanyBar(database: DatabaseSync, months: number, by: User, today: IsoDate): CompanyBar {
  requireHeadOfProduct(by, "Only the Head of Product sets the company's bar");
  // From here on the checker knows `by` is a HeadOfProductUser, so it can be
  // passed to writeCompanyBar, which accepts nothing else.
  requireBarMonths(months);
  writeCompanyBar(database, months, by, today);
  return requireCompanyBar(database);
}

// ---- One feature's bar ----

export function getFeatureBar(database: DatabaseSync, featureId: string): FeatureBar {
  const feature: Feature = requireFeature(database, featureId);
  const company: CompanyBar | null = readCompanyBar(database);
  const estimate: BarEstimate | null = readBarEstimate(database, featureId);
  return {
    inForce: barInForce(company, estimate, caseTarget(database, feature)),
    company: company,
    estimate: estimate,
  };
}

// Before the company has a bar, the PM types their own (PRD 03, R3). Once it
// has one, every feature is judged against it.
export function setBarEstimate(database: DatabaseSync, featureId: string, months: number, by: User, today: IsoDate): FeatureBar {
  requireFeature(database, featureId);
  if (readCompanyBar(database) !== null) {
    throw new ConflictError("The company has a bar. If the case misses it, say why in the brief.");
  }
  requireBarMonths(months);
  appendBarEstimate(database, featureId, { paybackMonths: months, changedOn: today, changedBy: by.name });
  return getFeatureBar(database, featureId);
}

// ---- The bar a case is judged against ----

// For runCase: a feature's case uses its bar in force; a case with no
// feature keeps the target it was created with.
export function paybackTargetForCase(database: DatabaseSync, initiative: Initiative): number {
  const feature: Feature | null = readFeatureByInitiative(database, initiative.id);
  if (feature === null) {
    return initiative.targetPaybackMonth;
  }
  return getFeatureBar(database, feature.id).inForce.paybackMonths;
}

// The company's bar, else the PM's estimate, else the case's own target.
export function barInForce(company: CompanyBar | null, estimate: BarEstimate | null, caseTargetMonths: number): BarInForce {
  if (company !== null) {
    return { paybackMonths: company.paybackMonths, source: "company", setBy: company.setBy, setOn: company.setOn };
  }
  if (estimate !== null) {
    return { paybackMonths: estimate.paybackMonths, source: "estimate", setBy: estimate.changedBy, setOn: estimate.changedOn };
  }
  return { paybackMonths: caseTargetMonths, source: "case", setBy: null, setOn: null };
}

// ---- Helpers ----

// Takes a HeadOfProductUser, not a User: the type says "only after
// requireHeadOfProduct".
function writeCompanyBar(database: DatabaseSync, months: number, by: HeadOfProductUser, today: IsoDate): void {
  appendCompanyBar(database, { paybackMonths: months, setOn: today, setBy: by.name });
}

function requireBarMonths(months: number): void {
  if (!Number.isInteger(months) || months < 1 || months > MAX_BAR_MONTHS) {
    throw new ValidationError(`The bar is a whole number of months, from 1 to ${MAX_BAR_MONTHS}`);
  }
}

function requireCompanyBar(database: DatabaseSync): CompanyBar {
  const bar: CompanyBar | null = readCompanyBar(database);
  if (bar === null) {
    throw new NotFoundError("The company has no bar");
  }
  return bar;
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}

function caseTarget(database: DatabaseSync, feature: Feature): number {
  const initiative: Initiative | null = readInitiative(database, feature.initiativeId);
  if (initiative === null) {
    throw new NotFoundError(`No case "${feature.initiativeId}" for feature "${feature.id}"`);
  }
  return initiative.targetPaybackMonth;
}
