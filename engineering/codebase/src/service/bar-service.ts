import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { BarEstimate, BarException, BarInForce, CompanyBar, FeatureBar } from "../domain/bar.ts";
import type { Initiative } from "../domain/initiative.ts";
import type { Feature, FinanceUser, User } from "../domain/portfolio.ts";
import {
  appendBarEstimate,
  appendCompanyBar,
  decideBarException as writeDecision,
  insertBarException,
  readBarEstimate,
  readBarException,
  readBarExceptions,
  readCompanyBar,
} from "../storage/bar.ts";
import { readInitiative } from "../storage/initiatives.ts";
import { readFeature, readFeatureByInitiative } from "../storage/portfolio.ts";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors.ts";
import { requireFinance } from "./user-service.ts";

// The bar every feature is judged against (PRD 03, R10): Finance sets it;
// a PM asks for an exception; only Finance's approval makes it count.

// Every case runs 36 months (DEFAULT_CASE_SETTINGS in portfolio-service.ts;
// a test keeps the two equal). A bar past the case's last month couldn't be
// tested, so it's refused when it's set.
export const MAX_BAR_MONTHS: number = 36;

export type ExceptionAnswer = "approve" | "reject";

// ---- The company bar (Finance) ----

export function getCompanyBar(database: DatabaseSync): CompanyBar | null {
  return readCompanyBar(database);
}

export function setCompanyBar(database: DatabaseSync, months: number, by: User, today: IsoDate): CompanyBar {
  requireFinance(by, "Only Finance sets the company's bar");
  requireBarMonths(months);
  appendCompanyBar(database, { paybackMonths: months, setOn: today, setBy: by.name });
  return requireCompanyBar(database);
}

// ---- One feature's bar ----

export function getFeatureBar(database: DatabaseSync, featureId: string): FeatureBar {
  const feature: Feature = requireFeature(database, featureId);
  const company: CompanyBar | null = readCompanyBar(database);
  const estimate: BarEstimate | null = readBarEstimate(database, featureId);
  const exceptions: BarException[] = readBarExceptions(database, featureId);
  return {
    inForce: barInForce(company, estimate, exceptions, caseTarget(database, feature)),
    company: company,
    estimate: estimate,
    waiting: exceptions.find((exception: BarException): boolean => exception.status === "waiting") ?? null,
    exceptions: exceptions,
  };
}

// Before Finance sets a bar, the PM types their own (PRD 03, R3). Once the
// company has one, the way to change it is an exception.
export function setBarEstimate(database: DatabaseSync, featureId: string, months: number, by: User, today: IsoDate): FeatureBar {
  requireFeature(database, featureId);
  if (readCompanyBar(database) !== null) {
    throw new ConflictError("The company has a bar. Ask Finance for an exception instead.");
  }
  requireBarMonths(months);
  appendBarEstimate(database, featureId, { paybackMonths: months, changedOn: today, changedBy: by.name });
  return getFeatureBar(database, featureId);
}

export function requestBarException(
  database: DatabaseSync,
  featureId: string,
  months: number,
  reason: string,
  by: User,
  today: IsoDate,
): FeatureBar {
  const bar: FeatureBar = getFeatureBar(database, featureId);
  if (bar.company === null) {
    throw new ConflictError("The company has no bar yet. Set your estimate instead.");
  }
  if (bar.waiting !== null) {
    throw new ConflictError("A request already waits for Finance. Wait for their answer first.");
  }
  requireBarMonths(months);
  const cleanReason: string = reason.trim();
  if (cleanReason === "") {
    throw new ValidationError("Say why this feature needs a different bar");
  }
  insertBarException(database, { featureId: featureId, paybackMonths: months, reason: cleanReason, requestedOn: today, requestedBy: by.name });
  return getFeatureBar(database, featureId);
}

export function answerBarException(
  database: DatabaseSync,
  featureId: string,
  exceptionId: number,
  answer: ExceptionAnswer,
  note: string,
  by: User,
  today: IsoDate,
): FeatureBar {
  requireFinance(by, "Only Finance approves or rejects an exception to the bar");
  // From here on the checker knows `by` is a FinanceUser, so it can be
  // passed to recordAnswer below, which accepts nothing else.
  const exception: BarException | null = readBarException(database, exceptionId);
  if (exception === null || exception.featureId !== featureId) {
    throw new NotFoundError(`No exception ${exceptionId} on "${featureId}"`);
  }
  if (exception.requestedBy === by.name) {
    throw new ForbiddenError("Nobody approves or rejects their own request");
  }
  recordAnswer(database, exception, answer, note, by, today);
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

// The precedence of tech spec FR7: an approved exception (the newest), else
// the company's bar, else the PM's estimate, else the case's own target.
export function barInForce(
  company: CompanyBar | null,
  estimate: BarEstimate | null,
  exceptions: BarException[],
  caseTargetMonths: number,
): BarInForce {
  const approved: BarException | undefined = exceptions.findLast(
    (exception: BarException): boolean => exception.status === "approved",
  );
  if (approved !== undefined) {
    return { paybackMonths: approved.paybackMonths, source: "exception", setBy: approved.decidedBy, setOn: approved.decidedOn };
  }
  if (company !== null) {
    return { paybackMonths: company.paybackMonths, source: "company", setBy: company.setBy, setOn: company.setOn };
  }
  if (estimate !== null) {
    return { paybackMonths: estimate.paybackMonths, source: "estimate", setBy: estimate.changedBy, setOn: estimate.changedOn };
  }
  return { paybackMonths: caseTargetMonths, source: "case", setBy: null, setOn: null };
}

// ---- Helpers ----

// Takes a FinanceUser, not a User: the type says "only after requireFinance".
function recordAnswer(
  database: DatabaseSync,
  exception: BarException,
  answer: ExceptionAnswer,
  note: string,
  by: FinanceUser,
  today: IsoDate,
): void {
  const status: "approved" | "rejected" = answer === "approve" ? "approved" : "rejected";
  const written: boolean = writeDecision(database, exception.id, { status: status, decidedOn: today, decidedBy: by.name, note: note.trim() });
  if (!written) {
    throw new ConflictError(`Exception ${exception.id} was already ${exception.status}`);
  }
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
