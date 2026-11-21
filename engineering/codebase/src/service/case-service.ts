import type { DatabaseSync } from "node:sqlite";
import type {
  Assumption,
  AssumptionKey,
  AssumptionRevision,
  Confidence,
  Evidence,
  IsoDate,
  ScenarioValues,
} from "../domain/assumption.ts";
import { originOf } from "../domain/case-sources.ts";
import type { CaseNumberOrigin } from "../domain/case-sources.ts";
import type { Initiative } from "../domain/initiative.ts";
import { buildCaseInputs, buildScenarioInputs, findMissingAssumptions } from "../ledger/case-inputs.ts";
import { findAssumptionFlags, suggestConfidence } from "../ledger/confidence.ts";
import type { AssumptionFlag } from "../ledger/confidence.ts";
import { findBreakEvenRetentionGain } from "../model/break-even.ts";
import type { BreakEvenResult } from "../model/break-even.ts";
import { findPaybackMonth } from "../model/payback.ts";
import type { PnlMonth } from "../model/retention-case.ts";
import { runScenarios } from "../model/scenarios.ts";
import { summarizeByYear } from "../model/summary.ts";
import type { YearSummary } from "../model/summary.ts";
import type { ScenarioName, ScenarioResults } from "../model/scenarios.ts";
import { appendEvidence, appendRevision, readAssumption } from "../storage/assumptions.ts";
import { insertInitiative, readInitiative } from "../storage/initiatives.ts";
import { paybackTargetForCase } from "./bar-service.ts";
import { readCaseAssumptions, refuseBaselineChange } from "./case-assumptions.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";

// Reading, changing and running a case. The API and the MCP server both call
// these functions, so neither holds business logic (decided 2026-10-21).
// "today" is always passed in, which keeps every function testable.

export interface AssumptionView {
  assumption: Assumption;
  // The lever map (read-only here) or the feature's bet, under its lever.
  origin: CaseNumberOrigin;
  suggestedConfidence: Confidence;
  flags: AssumptionFlag[];
}

export interface CaseView {
  initiative: Initiative;
  assumptions: AssumptionView[];
  // Assumptions still to fill in before the model can run.
  missing: AssumptionKey[];
}

export interface ScenarioOutcome {
  rows: PnlMonth[];
  paybackMonth: number | null;
  years: YearSummary[];
}

export interface CaseResults {
  scenarios: Record<ScenarioName, ScenarioOutcome>;
  // The month the case must pay back by: a feature's bar in force (PRD 03,
  // R10), or the case's own target when it has no feature.
  targetPaybackMonth: number;
  // For the base scenario, against targetPaybackMonth.
  breakEven: BreakEvenResult;
}

// A person changing an assumption directly (not through the inbox).
export interface AssumptionChange {
  customer: string;
  need: string;
  values: ScenarioValues;
  confidence: Confidence;
  owner: string;
  reason: string;
  source: "manual" | "import";
}

export function createInitiative(database: DatabaseSync, initiative: Initiative): void {
  if (readInitiative(database, initiative.id) !== null) {
    throw new ConflictError(`An initiative with id "${initiative.id}" already exists`);
  }
  insertInitiative(database, initiative);
}

export function requireInitiative(database: DatabaseSync, initiativeId: string): Initiative {
  const initiative: Initiative | null = readInitiative(database, initiativeId);
  if (initiative === null) {
    throw new NotFoundError(`No initiative "${initiativeId}"`);
  }
  return initiative;
}

export function getCaseView(database: DatabaseSync, initiativeId: string): CaseView {
  const initiative: Initiative = requireInitiative(database, initiativeId);
  const assumptions: Assumption[] = readCaseAssumptions(database, initiativeId);

  const views: AssumptionView[] = [];
  for (const assumption of assumptions) {
    views.push({
      assumption: assumption,
      origin: originOf(assumption.key),
      suggestedConfidence: suggestConfidence(assumption.evidence, assumption.measuresEffect),
      flags: findAssumptionFlags(assumption),
    });
  }
  return { initiative: initiative, assumptions: views, missing: findMissingAssumptions(assumptions) };
}

export function runCase(database: DatabaseSync, initiativeId: string): CaseResults {
  const initiative: Initiative = requireInitiative(database, initiativeId);
  const assumptions: Assumption[] = readCaseAssumptions(database, initiativeId);
  const missing: AssumptionKey[] = findMissingAssumptions(assumptions);
  if (missing.length > 0) {
    throw new ConflictError(`The case can't run yet. Missing: ${missing.join(", ")}`);
  }

  const results: ScenarioResults = runScenarios(buildScenarioInputs(initiative, assumptions));
  const scenarios: Record<ScenarioName, ScenarioOutcome> = {
    pessimistic: outcomeOf(results.pessimistic),
    base: outcomeOf(results.base),
    optimistic: outcomeOf(results.optimistic),
  };
  const target: number = paybackTargetForCase(database, initiative);
  const breakEven: BreakEvenResult = findBreakEvenRetentionGain(buildCaseInputs(initiative, assumptions, "base"), target);
  return { scenarios: scenarios, targetPaybackMonth: target, breakEven: breakEven };
}

function outcomeOf(rows: PnlMonth[]): ScenarioOutcome {
  return { rows: rows, paybackMonth: findPaybackMonth(rows), years: summarizeByYear(rows) };
}

// Adds a new revision; the old one stays in the history (core principle 2).
export function changeAssumption(
  database: DatabaseSync,
  initiativeId: string,
  key: AssumptionKey,
  change: AssumptionChange,
  changedBy: string,
  today: IsoDate,
): Assumption {
  requireInitiative(database, initiativeId);
  refuseBaselineChange(database, initiativeId, key);
  checkScenarioOrder(key, change.values);

  const revision: AssumptionRevision = {
    values: change.values,
    confidence: change.confidence,
    source: change.source,
    owner: change.owner,
    changedOn: today,
    changedBy: changedBy,
    reason: change.reason,
  };
  appendRevision(database, initiativeId, key, { customer: change.customer, need: change.need }, revision);
  return requireAssumption(database, initiativeId, key);
}

export function addEvidence(
  database: DatabaseSync,
  initiativeId: string,
  key: AssumptionKey,
  evidence: Evidence,
): Assumption {
  // Evidence hangs off an assumption, so the assumption must have a value
  // first; otherwise the evidence would be stored but never shown. A
  // lever's evidence is its figures, on the lever map.
  refuseBaselineChange(database, initiativeId, key);
  requireAssumption(database, initiativeId, key);
  appendEvidence(database, initiativeId, key, evidence);
  return requireAssumption(database, initiativeId, key);
}

export function requireAssumption(database: DatabaseSync, initiativeId: string, key: AssumptionKey): Assumption {
  const assumption: Assumption | null = readAssumption(database, initiativeId, key);
  if (assumption === null) {
    throw new NotFoundError(`No value yet for "${key}"`);
  }
  return assumption;
}

// Pessimistic, base and optimistic must be in order for the assumption to
// mean what its scenario says. Whether "pessimistic" is the lower or the
// higher number depends on the line: a pessimistic cost is a *higher* one.
// So this only checks that base sits between the other two.
export function checkScenarioOrder(key: AssumptionKey, values: ScenarioValues): void {
  const low: boolean = values.pessimistic.lessThanOrEqualTo(values.base) && values.base.lessThanOrEqualTo(values.optimistic);
  const high: boolean =
    values.pessimistic.greaterThanOrEqualTo(values.base) && values.base.greaterThanOrEqualTo(values.optimistic);
  if (!low && !high) {
    throw new ValidationError(`For "${key}", the base value must sit between the pessimistic and optimistic values`);
  }
}
