import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { ForecastDecision, ForecastStatus } from "../domain/forecast.ts";
import type { Feature, User } from "../domain/portfolio.ts";
import { insertForecastDecision, readForecastDecisions } from "../storage/forecast.ts";
import { readPitchVersions } from "../storage/pitch.ts";
import { readFeature } from "../storage/portfolio.ts";
import { ConflictError, ForbiddenError, NotFoundError } from "./errors.ts";

// The company forecast (founder, 2026-12-04): after its pitch, a feature
// joins the forecast, or doesn't. Only a feature in the forecast can be
// switched on in Company projections. It joins with its newest frozen
// pitch version and keeps that version until someone moves it to a newer
// one: the forecast never follows the live case (core principle 4). The
// product team decides (the PM or the Head of Product); Finance reads.

export function getForecast(database: DatabaseSync, featureId: string): ForecastStatus {
  requireFeature(database, featureId);
  const history: ForecastDecision[] = readForecastDecisions(database, featureId);
  return {
    current: history[history.length - 1] ?? null,
    newestFrozen: newestFrozenVersion(database, featureId),
    history: history,
  };
}

// Joins the forecast, or moves to the newest frozen version if it's in
// already with an older one.
export function addToForecast(database: DatabaseSync, featureId: string, by: User, today: IsoDate): ForecastStatus {
  requireProductTeam(by);
  const status: ForecastStatus = getForecast(database, featureId);
  if (status.newestFrozen === null) {
    throw new ConflictError("Freeze a version of the pitch first: the forecast uses a frozen version, never the live case");
  }
  if (status.current !== null && status.current.included && status.current.version === status.newestFrozen) {
    throw new ConflictError(`Version ${status.newestFrozen} is already in the forecast`);
  }
  insertForecastDecision(database, featureId, { included: true, version: status.newestFrozen, decidedOn: today, decidedBy: by.name });
  return getForecast(database, featureId);
}

export function removeFromForecast(database: DatabaseSync, featureId: string, by: User, today: IsoDate): ForecastStatus {
  requireProductTeam(by);
  const status: ForecastStatus = getForecast(database, featureId);
  if (status.current === null || !status.current.included) {
    throw new ConflictError("The feature isn't in the forecast");
  }
  insertForecastDecision(database, featureId, { included: false, version: null, decidedOn: today, decidedBy: by.name });
  return getForecast(database, featureId);
}

// The frozen version the forecast uses for this feature, or null when the
// feature isn't in the forecast.
export function forecastVersion(database: DatabaseSync, featureId: string): number | null {
  const history: ForecastDecision[] = readForecastDecisions(database, featureId);
  const current: ForecastDecision | undefined = history[history.length - 1];
  if (current === undefined || !current.included) {
    return null;
  }
  return current.version;
}

function newestFrozenVersion(database: DatabaseSync, featureId: string): number | null {
  let newest: number | null = null;
  for (const stored of readPitchVersions(database, featureId)) {
    if (newest === null || stored.version > newest) {
      newest = stored.version;
    }
  }
  return newest;
}

function requireProductTeam(user: User): void {
  if (user.role === "finance") {
    throw new ForbiddenError("The product team decides which features join the forecast; Finance reads it");
  }
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
