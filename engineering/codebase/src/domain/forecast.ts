import type { IsoDate } from "./assumption.ts";

// The company forecast (founder, 2026-12-04): the last decision on a
// feature, after its pitch. A feature joins the forecast with one of its
// frozen pitch versions; only features in the forecast can be switched on
// in Company projections (the pro forma, cash burn and runway, valuation).
// The forecast uses the frozen version named, never the live case, so the
// numbers can't move under it (core principle 4). Every decision is kept:
// joining, changing the version and leaving are each a new row (core
// principle 2).

export interface ForecastDecision {
  // True: the feature is in the forecast with `version`. False: it left.
  included: boolean;
  version: number | null;
  decidedOn: IsoDate;
  decidedBy: string;
}

export interface ForecastStatus {
  // The newest decision; null when nobody has decided yet.
  current: ForecastDecision | null;
  // The newest frozen pitch version, the one a decision would use; null
  // when nothing is frozen yet.
  newestFrozen: number | null;
  // Every decision, oldest first.
  history: ForecastDecision[];
}
