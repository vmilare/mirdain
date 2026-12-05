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
import type { CompanyValuation } from "../domain/valuation.ts";
import { buildScenarioInputs, findMissingAssumptions } from "../ledger/case-inputs.ts";
import { findAssumptionFlags, suggestConfidence } from "../ledger/confidence.ts";
import type { AssumptionFlag } from "../ledger/confidence.ts";
import { findBreakEvenRetentionGain } from "../model/break-even.ts";
import type { BreakEvenResult } from "../model/break-even.ts";
import { findPaybackMonth } from "../model/payback.ts";
import { valueCase } from "../model/case-value.ts";
import { ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { StandardTreeValue } from "../model/engine/retention-adapter.ts";
import { runRetentionCase } from "../model/retention-case.ts";
import type { PnlMonth, RetentionCaseInputs } from "../model/retention-case.ts";
import { runScenarios } from "../model/scenarios.ts";
import { summarizeByYear } from "../model/summary.ts";
import type { YearSummary } from "../model/summary.ts";
import type { ScenarioInputs, ScenarioName, ScenarioResults } from "../model/scenarios.ts";
import { appendEvidence, appendRevision, readAssumption } from "../storage/assumptions.ts";
import { insertInitiative, readInitiative } from "../storage/initiatives.ts";
import type { PaybackTarget } from "../domain/company-goals.ts";
import { paybackTargetForCase } from "./payback-target-service.ts";
import { readCaseAssumptions, refuseBaselineChange } from "./case-assumptions.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { getCompanyValuation } from "./valuation-service.ts";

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
  // The cumulative net impact at the case's last month (PRD 05, R9).
  netImpactAtHorizon: Decimal;
  // DCF and EV/Sales; null until the company's valuation settings exist.
  value: StandardTreeValue | null;
}

export interface CaseResults {
  scenarios: Record<ScenarioName, ScenarioOutcome>;
  // The month the case must pay back by, and where it comes from: the
  // main goal's month for a feature's case (payback-target-service.ts).
  paybackTarget: PaybackTarget;
  // For the base scenario, against the payback target.
  breakEven: BreakEvenResult;
  // The settings the values were computed with, or null.
  valuation: CompanyValuation | null;
}

// A person changing an assumption directly (not through the inbox).
export interface AssumptionChange {
  customer: string;
  need: string;
  values: ScenarioValues;
  confidence: Confidence;
  owner: string;
  reason: string;
  source: "manual" | "import" | "ideation";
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

  const inputs: ScenarioInputs = buildScenarioInputs(initiative, assumptions);
  const results: ScenarioResults = runScenarios(inputs);
  const valuation: CompanyValuation | null = getCompanyValuation(database).current;
  const scenarios: Record<ScenarioName, ScenarioOutcome> = {
    pessimistic: outcomeOf(results.pessimistic, inputs.pessimistic, valuation),
    base: outcomeOf(results.base, inputs.base, valuation),
    optimistic: outcomeOf(results.optimistic, inputs.optimistic, valuation),
  };
  const target: PaybackTarget = paybackTargetForCase(database, initiative);
  const breakEven: BreakEvenResult = findBreakEvenRetentionGain(inputs.base, target.month);
  return { scenarios: scenarios, paybackTarget: target, breakEven: breakEven, valuation: valuation };
}

function outcomeOf(rows: PnlMonth[], inputs: RetentionCaseInputs, valuation: CompanyValuation | null): ScenarioOutcome {
  const last: PnlMonth | undefined = rows[rows.length - 1];
  return {
    rows: rows,
    paybackMonth: findPaybackMonth(rows),
    years: summarizeByYear(rows),
    netImpactAtHorizon: last?.cumulativeNetImpact ?? ZERO,
    value: valuation === null ? null : valueCase(inputs, valuation),
  };
}

// The base scenario's payback month with one assumption's values swapped
// for others: a card's effect before the PM decides (PRD 05, R8). Nothing
// is saved. Null when the case can't run, or never pays back.
export function paybackWithValues(database: DatabaseSync, initiativeId: string, key: AssumptionKey, values: ScenarioValues): number | null {
  const initiative: Initiative = requireInitiative(database, initiativeId);
  const swapped: Assumption[] = withValues(readCaseAssumptions(database, initiativeId), key, values);
  if (findMissingAssumptions(swapped).length > 0) {
    return null;
  }
  return findPaybackMonth(runRetentionCase(buildScenarioInputs(initiative, swapped).base));
}

// A new list where one assumption has other values. The list and the
// assumptions it was given stay as they were: each changed level is a fresh
// copy (`{ ...old, field: new }` copies every field, then replaces one), so
// a caller still holding the old list never sees it change underneath it.
function withValues(assumptions: Assumption[], key: AssumptionKey, values: ScenarioValues): Assumption[] {
  const result: Assumption[] = [];
  for (const assumption of assumptions) {
    if (assumption.key === key) {
      result.push({ ...assumption, current: { ...assumption.current, values: values } });
    } else {
      result.push(assumption);
    }
  }
  return result;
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
