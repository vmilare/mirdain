import type { DatabaseSync } from "node:sqlite";
import type { Assumption, AssumptionKey, AssumptionRevision, IsoDate } from "../domain/assumption.ts";
import { BASELINE_SOURCES, isBaselineKey } from "../domain/case-sources.ts";
import type { BaselineKey, BaselineSource } from "../domain/case-sources.ts";
import type { Lever } from "../domain/levers.ts";
import type { Feature } from "../domain/portfolio.ts";
import { RETENTION_ASSUMPTION_KEYS, RETENTION_TEMPLATE } from "../ledger/retention-template.ts";
import type { Decimal } from "../model/decimal.ts";
import { readAssumptions } from "../storage/assumptions.ts";
import { readFeatureByInitiative } from "../storage/portfolio.ts";
import { ConflictError } from "./errors.ts";
import { getProductLevers } from "./lever-service.ts";
import type { ProductLevers } from "./lever-service.ts";

// The assumptions a case runs on (PRD 05, 2026-11-20: one source for every
// number). For a feature's case, the eight numbers of the product's business
// are read from its levers, the same values the lever map shows, and the
// same in all three scenarios: the scenarios vary the feature's bet, not
// the business (decision log, 2026-11-20). The feature's own assumptions
// are the ones stored with the case. A case with no feature (the first
// prototype's, and test fixtures) keeps everything it stored.
//
// Every reader of a case (its view, its run, freezing a version) goes
// through here, so no screen can show a stored copy instead of the lever.

export function readCaseAssumptions(database: DatabaseSync, initiativeId: string): Assumption[] {
  const stored: Assumption[] = readAssumptions(database, initiativeId);
  const feature: Feature | null = readFeatureByInitiative(database, initiativeId);
  if (feature === null) {
    return stored;
  }
  const levers: ProductLevers = getProductLevers(database, feature.productId);
  const assumptions: Assumption[] = [];
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    const found: Assumption | null = isBaselineKey(key)
      ? fromLever(initiativeId, key, levers, feature)
      : (stored.find((item: Assumption): boolean => item.key === key) ?? null);
    if (found !== null) {
      assumptions.push(found);
    }
  }
  return assumptions;
}

// Refuses a change to a number the lever map holds, with where to change it.
// Called by every path that writes a case's assumption: a person, an
// import, an accepted proposal, a closed gap.
export function refuseBaselineChange(database: DatabaseSync, initiativeId: string, key: AssumptionKey): void {
  if (isBaselineKey(key) && readFeatureByInitiative(database, initiativeId) !== null) {
    throw new ConflictError(
      `"${key}" comes from the product's lever map (${BASELINE_SOURCES[key]}), so the case can't change it. ` +
        "Change it on the lever map: reopen that step, or propose a range with propose_lever_range.",
    );
  }
}

// One baseline number as an assumption, read from its lever. Null when the
// product has no value for it yet: the case then lists it as missing.
function fromLever(initiativeId: string, key: BaselineKey, levers: ProductLevers, feature: Feature): Assumption | null {
  const source: BaselineSource = BASELINE_SOURCES[key];
  const revision: AssumptionRevision | null = source === "activeUsers" ? fromActiveUsers(levers, feature) : fromLeverValue(levers, source, feature);
  if (revision === null) {
    return null;
  }
  return {
    initiativeId: initiativeId,
    key: key,
    unit: RETENTION_TEMPLATE[key].unit,
    customer: "",
    need: "",
    measuresEffect: RETENTION_TEMPLATE[key].measuresEffect,
    current: revision,
    history: [],
    evidence: [],
  };
}

function fromLeverValue(levers: ProductLevers, id: Exclude<BaselineSource, "activeUsers">, feature: Feature): AssumptionRevision | null {
  const lever: Lever | undefined = levers.levers.find((item: Lever): boolean => item.id === id);
  if (lever === undefined) {
    return null;
  }
  return sameInEveryScenario(lever.value, {
    confidence: lever.confidence,
    owner: lever.owner,
    changedOn: lever.enteredOn ?? feature.createdOn,
    reason: lever.source,
  });
}

function fromActiveUsers(levers: ProductLevers, feature: Feature): AssumptionRevision | null {
  if (levers.startingUsers === null) {
    return null;
  }
  const month: string = levers.startingUsersAsOf ?? "";
  return sameInEveryScenario(levers.startingUsers, {
    confidence: "high",
    owner: "Product figures",
    changedOn: feature.createdOn,
    reason: `Active users at the end of ${month}`,
  });
}

interface Signature {
  confidence: AssumptionRevision["confidence"];
  owner: string;
  changedOn: IsoDate;
  reason: string;
}

function sameInEveryScenario(value: Decimal, signature: Signature): AssumptionRevision {
  return {
    values: { pessimistic: value, base: value, optimistic: value },
    confidence: signature.confidence,
    source: "lever map",
    owner: signature.owner,
    changedOn: signature.changedOn,
    changedBy: signature.owner,
    reason: signature.reason,
  };
}
