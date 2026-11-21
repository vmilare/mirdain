import type { DatabaseSync } from "node:sqlite";
import type { Assumption, IsoDate } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import { buildCaseInputs, findMissingAssumptions } from "../ledger/case-inputs.ts";
import { compareWithActuals } from "../model/actuals.ts";
import type { ActualEntry, Variance } from "../model/actuals.ts";
import { freezeProjection } from "../model/freeze.ts";
import type { FrozenProjection } from "../model/freeze.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import { inTransaction } from "../storage/database.ts";
import {
  appendActual,
  insertFrozenVersion,
  listFrozenVersions,
  readFrozenVersion,
  readLatestActuals,
} from "../storage/versions.ts";
import type { StoredFrozenVersion } from "../storage/versions.ts";
import { readCaseAssumptions } from "./case-assumptions.ts";
import { requireInitiative } from "./case-service.ts";
import { ConflictError, NotFoundError } from "./errors.ts";

// Freezing the approved projection (F4) and tracking actuals against it (F5).

export function freezeCase(
  database: DatabaseSync,
  initiativeId: string,
  label: string,
  scenario: ScenarioName,
  today: IsoDate,
): StoredFrozenVersion {
  const initiative: Initiative = requireInitiative(database, initiativeId);
  const assumptions: Assumption[] = readCaseAssumptions(database, initiativeId);
  if (findMissingAssumptions(assumptions).length > 0) {
    throw new ConflictError("Only a complete case can be frozen");
  }

  const projection: FrozenProjection = freezeProjection(
    label,
    today,
    scenario,
    buildCaseInputs(initiative, assumptions, scenario),
  );
  const id: number = insertFrozenVersion(database, initiativeId, projection);
  return requireFrozenVersion(database, id);
}

export function listVersions(database: DatabaseSync, initiativeId: string): StoredFrozenVersion[] {
  requireInitiative(database, initiativeId);
  return listFrozenVersions(database, initiativeId);
}

export function requireFrozenVersion(database: DatabaseSync, versionId: number): StoredFrozenVersion {
  const version: StoredFrozenVersion | null = readFrozenVersion(database, versionId);
  if (version === null) {
    throw new NotFoundError(`No frozen version #${versionId}`);
  }
  return version;
}

// All entries are saved together or not at all, so a CSV with one bad row
// doesn't leave half a month recorded.
export function recordActuals(
  database: DatabaseSync,
  initiativeId: string,
  entries: ActualEntry[],
  recordedBy: string,
  today: IsoDate,
): ActualEntry[] {
  requireInitiative(database, initiativeId);
  inTransaction(database, (): void => {
    for (const entry of entries) {
      appendActual(database, initiativeId, entry, today, recordedBy);
    }
  });
  return readLatestActuals(database, initiativeId);
}

export function listActuals(database: DatabaseSync, initiativeId: string): ActualEntry[] {
  requireInitiative(database, initiativeId);
  return readLatestActuals(database, initiativeId);
}

// Actuals beyond the frozen horizon are left out rather than refused: the
// case may run longer than the approved projection.
export function compareVersion(database: DatabaseSync, versionId: number): Variance[] {
  const version: StoredFrozenVersion = requireFrozenVersion(database, versionId);
  const actuals: ActualEntry[] = readLatestActuals(database, version.initiativeId);
  const inHorizon: ActualEntry[] = actuals.filter(
    (entry: ActualEntry): boolean => entry.month <= version.projection.rows.length,
  );
  return compareWithActuals(version.projection, inHorizon);
}
