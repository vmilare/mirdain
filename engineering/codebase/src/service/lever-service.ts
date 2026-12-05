import type { DatabaseSync } from "node:sqlite";
import { isLeverId, LEVER_FIGURES, LEVERS } from "../domain/levers.ts";
import type { AcceptedRange, Lever, LeverId, LeverRange } from "../domain/levers.ts";
import type { Confidence } from "../domain/assumption.ts";
import type { IsoMonth, MetricInput, MetricKey } from "../domain/portfolio.ts";
import { decimalFromString, ONE, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { readCurrentLeverRanges } from "../storage/lever-ranges.ts";
import { readLatestSignoff } from "../storage/company-setup.ts";
import type { ProfileSignoff } from "../storage/company-setup.ts";
import type { Derived, ProductProfile, ProfileValues } from "../model/company/statements.ts";
import { readProduct } from "../storage/portfolio.ts";
import type { Product } from "../domain/portfolio.ts";
import { LAUNCH_PLAN_LEVERS } from "../domain/launch-plan.ts";
import type { LaunchPlanValue } from "../domain/launch-plan.ts";
import { readLaunchPlan } from "../storage/launch-plan.ts";
import { readCurrentMetricInputs } from "../storage/product-metrics.ts";
import { NotFoundError } from "./errors.ts";

// A product's value levers (PRD 04, R1, R2, R2b, R7): today's value with
// its source and owner, and the range the map moves it across. Everything
// is derived from the product's stored figures and the ranges the PM
// accepted; nothing about the levers is saved.

// Levers the product's figures don't record. Until company setup (PRD 02)
// signs a profile, each takes a standard value (R7): the taxes from the
// standard template for a payment institution; the fixed costs, which only
// the company knows, a fictional demo figure (founder, 2026-12-02).
interface StandardValue {
  value: Decimal;
  source: string;
  owner: string;
  confidence: Confidence;
}

const STANDARD_VALUES: Map<LeverId, StandardValue> = new Map<LeverId, StandardValue>([
  [
    "revenueTaxRate",
    {
      value: decimalFromString("0.1125"),
      source: "Standard template: PIS/COFINS and ISS on revenue, until company setup",
      owner: "Standard template",
      confidence: "medium",
    },
  ],
  [
    "incomeTaxRate",
    {
      value: decimalFromString("0.34"),
      source: "Standard template: IRPJ (25%) and CSLL (9%) on profit, until company setup",
      owner: "Standard template",
      confidence: "medium",
    },
  ],
  [
    "fixedCostsPerMonth",
    {
      value: decimalFromString("28000000"),
      source: "Demo figure (fictional): the product's people, platform and overhead, until company setup",
      owner: "Standard template",
      confidence: "low",
    },
  ],
]);

// The standard template's value for a lever, shown beside the company's
// own in company setup (PRD 02); null for a lever the template doesn't set.
export function standardTemplateValue(id: LeverId): Decimal | null {
  return STANDARD_VALUES.get(id)?.value ?? null;
}

// When the history never moved (interchange, capped by regulation), it says
// nothing about what's plausible, so the default ±10% takes over (PRD 04,
// R2b). Any movement counts: 0.3 points of retention look small and are
// worth millions, so "small" can't be judged by size.
const DEFAULT_SPREAD: Decimal = decimalFromString("0.1");
const TWO: Decimal = decimalFromString("2");

export interface ProductLevers {
  productId: string;
  // The customers at the start: a fact the product tree needs, not a lever.
  startingUsers: Decimal | null;
  startingUsersAsOf: IsoMonth | null;
  levers: Lever[];
  // Levers the product's figures can't give a value for yet.
  missing: LeverId[];
  // False until company setup signs a profile (PRD 02): values come from the
  // figures entered in the app (R7).
  profileSigned: boolean;
}

// One month's value of a lever, with the figure it was read or computed from
// (for its source and owner).
interface Point {
  month: IsoMonth;
  value: Decimal;
  from: MetricInput;
}

type Month = Map<MetricKey, MetricInput>;

export function getProductLevers(database: DatabaseSync, productId: string): ProductLevers {
  const product: Product | null = readProduct(database, productId);
  if (product === null) {
    throw new NotFoundError(`No product "${productId}"`);
  }
  if (product.kind === "hypothetical") {
    return launchLevers(database, productId);
  }
  const months: [IsoMonth, Month][] = byMonth(readCurrentMetricInputs(database, productId));
  const accepted: Map<LeverId, AcceptedRange> = readCurrentLeverRanges(database, productId);
  const levers: Lever[] = [];
  const missing: LeverId[] = [];
  const signoff: ProfileSignoff | null = readLatestSignoff(database);
  for (const id of leverIds()) {
    const lever: Lever | null = buildLever(id, seriesOf(id, months), accepted.get(id) ?? null, profileValue(id, productId, signoff));
    if (lever === null) {
      missing.push(id);
    } else {
      levers.push(lever);
    }
  }
  const latest: [IsoMonth, Month] | undefined = months[months.length - 1];
  const starting: MetricInput | undefined = latest?.[1].get("activeUsers");
  return {
    productId: productId,
    startingUsers: starting?.value ?? null,
    startingUsersAsOf: starting?.month ?? null,
    levers: levers,
    missing: missing,
    profileSigned: signoff !== null,
  };
}

// A product not sold yet (PRD 08, R2): its levers are its launch plan, it
// starts with no customers, and the taxes stay the company's.
function launchLevers(database: DatabaseSync, productId: string): ProductLevers {
  const plan: Map<LeverId, LaunchPlanValue> = readLaunchPlan(database, productId);
  const accepted: Map<LeverId, AcceptedRange> = readCurrentLeverRanges(database, productId);
  const signoff: ProfileSignoff | null = readLatestSignoff(database);
  const levers: Lever[] = [];
  const missing: LeverId[] = [];
  for (const id of leverIds()) {
    const planned: LaunchPlanValue | undefined = plan.get(id);
    let lever: Lever | null = null;
    if (LAUNCH_PLAN_LEVERS.includes(id)) {
      lever = planned === undefined ? null : plannedLever(id, planned, accepted.get(id) ?? null);
    } else {
      lever = buildLever(id, [], accepted.get(id) ?? null, profileValue(id, productId, signoff));
    }
    if (lever === null) {
      missing.push(id);
    } else {
      levers.push(lever);
    }
  }
  return { productId: productId, startingUsers: ZERO, startingUsersAsOf: null, levers: levers, missing: missing, profileSigned: signoff !== null };
}

function plannedLever(id: LeverId, planned: LaunchPlanValue, accepted: AcceptedRange | null): Lever {
  return {
    id: id,
    label: LEVERS[id].label,
    unit: LEVERS[id].unit,
    value: planned.value,
    source: `Launch plan: ${planned.source}`,
    owner: planned.enteredBy,
    confidence: planned.confidence,
    asOf: null,
    enteredOn: planned.enteredOn,
    range: rangeFor(planned.value, [], accepted, LEVERS[id].unit === "fraction"),
    figures: [],
    suggested: false,
  };
}

// The signed company profile's value for a lever the product's figures
// don't give (PRD 02, R7): the product's tax-on-revenue rate and fixed
// costs, the company's tax-on-profit rate. null before sign-off, or when
// the statements couldn't give it: the standard template stays.
function profileValue(id: LeverId, productId: string, signoff: ProfileSignoff | null): StandardValue | null {
  if (signoff === null) {
    return null;
  }
  const profile: ProfileValues = signoff.profile;
  const product: ProductProfile | undefined = profile.products.find((item: ProductProfile): boolean => item.productId === productId);
  let derived: Derived | null = null;
  if (id === "revenueTaxRate") {
    derived = product?.revenueTaxRate ?? null;
  } else if (id === "fixedCostsPerMonth") {
    derived = product?.fixedCostsPerMonth ?? null;
  } else if (id === "incomeTaxRate") {
    derived = profile.incomeTaxRate;
  }
  if (derived === null) {
    return null;
  }
  return {
    value: derived.value,
    source: `Company profile, signed by ${signoff.signedBy} on ${signoff.signedOn}: the statements from ${profile.fromMonth ?? "?"} to ${profile.toMonth ?? "?"} (${derived.cells.length} cells)`,
    owner: signoff.signedBy,
    confidence: "high",
  };
}

// ---- Each lever's monthly values ----

function seriesOf(id: LeverId, months: [IsoMonth, Month][]): Point[] {
  switch (id) {
    case "monthlyRetention":
      return retentionSeries(months);
    case "retentionTrendPerMonth":
      return trendSeries(retentionSeries(months));
    case "newUsersPerMonth":
      return figureSeries(months, "newUsers");
    case "averageBalancePerUser":
      return figureSeries(months, "averageBalance");
    case "monthlyYieldKeptOnBalances":
      return figureSeries(months, "yieldKept");
    case "cardSpendPerUser":
      return figureSeries(months, "cardSpend");
    case "interchangeRate":
      return figureSeries(months, "interchangeRate");
    case "costToServePerUser":
      return costToServeSeries(months);
    case "customerAcquisitionCost":
      return cacSeries(months);
    case "revenueTaxRate":
    case "incomeTaxRate":
    case "fixedCostsPerMonth":
      // No figure: a standard value (buildLever).
      return [];
  }
}

function figureSeries(months: [IsoMonth, Month][], key: MetricKey): Point[] {
  const points: Point[] = [];
  for (const [month, figures] of months) {
    const figure: MetricInput | undefined = figures.get(key);
    if (figure !== undefined) {
      points.push({ month: month, value: figure.value, from: figure });
    }
  }
  return points;
}

// 1 − churned ÷ active at the month's start (last month's end). The first
// month has no start, so it has no retention.
function retentionSeries(months: [IsoMonth, Month][]): Point[] {
  const points: Point[] = [];
  for (let index: number = 1; index < months.length; index++) {
    const start: MetricInput | undefined = months[index - 1]?.[1].get("activeUsers");
    const entry: [IsoMonth, Month] | undefined = months[index];
    const churned: MetricInput | undefined = entry?.[1].get("churnedUsers");
    if (entry !== undefined && start !== undefined && churned !== undefined && start.value.greaterThan(ZERO)) {
      points.push({ month: entry[0], value: ONE.minus(churned.value.dividedBy(start.value)), from: churned });
    }
  }
  return points;
}

// The change in retention from one month to the next. Today's value is the
// average change over the whole history (its slope).
function trendSeries(retention: Point[]): Point[] {
  const points: Point[] = [];
  for (let index: number = 1; index < retention.length; index++) {
    const before: Point | undefined = retention[index - 1];
    const now: Point | undefined = retention[index];
    if (before !== undefined && now !== undefined) {
      points.push({ month: now.month, value: now.value.minus(before.value), from: now.from });
    }
  }
  const first: Point | undefined = retention[0];
  const last: Point | undefined = retention[retention.length - 1];
  const lastChange: Point | undefined = points[points.length - 1];
  if (first === undefined || last === undefined || lastChange === undefined || retention.length < 2) {
    return points;
  }
  // Replace the last point's value with the slope, so "today" is the
  // history's average erosion, not one month's noise.
  const slope: Decimal = last.value.minus(first.value).dividedBy(retention.length - 1);
  points[points.length - 1] = { month: lastChange.month, value: slope, from: lastChange.from };
  return points;
}

// Cost to serve ÷ average active users in the month.
function costToServeSeries(months: [IsoMonth, Month][]): Point[] {
  const points: Point[] = [];
  for (let index: number = 1; index < months.length; index++) {
    const start: MetricInput | undefined = months[index - 1]?.[1].get("activeUsers");
    const entry: [IsoMonth, Month] | undefined = months[index];
    const end: MetricInput | undefined = entry?.[1].get("activeUsers");
    const cost: MetricInput | undefined = entry?.[1].get("costToServe");
    if (entry !== undefined && start !== undefined && end !== undefined && cost !== undefined) {
      const average: Decimal = start.value.plus(end.value).dividedBy(TWO);
      if (average.greaterThan(ZERO)) {
        points.push({ month: entry[0], value: cost.value.dividedBy(average), from: cost });
      }
    }
  }
  return points;
}

// Acquisition spend ÷ new users.
function cacSeries(months: [IsoMonth, Month][]): Point[] {
  const points: Point[] = [];
  for (const [month, figures] of months) {
    const spend: MetricInput | undefined = figures.get("acquisitionSpend");
    const added: MetricInput | undefined = figures.get("newUsers");
    if (spend !== undefined && added !== undefined && added.value.greaterThan(ZERO)) {
      points.push({ month: month, value: spend.value.dividedBy(added.value), from: spend });
    }
  }
  return points;
}

// ---- From a series to a lever ----

function buildLever(id: LeverId, series: Point[], accepted: AcceptedRange | null, signed: StandardValue | null): Lever | null {
  const fraction: boolean = LEVERS[id].unit === "fraction";
  if (signed !== null) {
    // From the company's own statements, signed by Finance: no longer a
    // suggestion (founder, 2026-12-02).
    return {
      id: id,
      label: LEVERS[id].label,
      unit: LEVERS[id].unit,
      value: signed.value,
      source: signed.source,
      owner: signed.owner,
      confidence: signed.confidence,
      asOf: null,
      enteredOn: null,
      range: rangeFor(signed.value, [], accepted, fraction),
      figures: [],
      suggested: false,
    };
  }
  const standard: StandardValue | undefined = STANDARD_VALUES.get(id);
  if (standard !== undefined) {
    return {
      id: id,
      label: LEVERS[id].label,
      unit: LEVERS[id].unit,
      value: standard.value,
      source: standard.source,
      owner: standard.owner,
      confidence: standard.confidence,
      asOf: null,
      enteredOn: null,
      range: rangeFor(standard.value, [], accepted, fraction),
      figures: [],
      suggested: true,
    };
  }
  const today: Point | undefined = series[series.length - 1];
  if (today === undefined) {
    return null;
  }
  return {
    id: id,
    label: LEVERS[id].label,
    unit: LEVERS[id].unit,
    value: today.value,
    source: today.from.source,
    owner: today.from.enteredBy,
    // Figures the company recorded: what happened, not a guess.
    confidence: "high",
    asOf: today.month,
    enteredOn: today.from.enteredOn,
    range: rangeFor(today.value, series, accepted, fraction),
    figures: LEVER_FIGURES[id],
    suggested: false,
  };
}

// R2b, in order: a range the PM set (an accepted benchmark, or their own
// estimate, which is only as sure as a guess); else the history's low and high,
// when it moved; else ±10%, unsourced, kept between 0 and 1 for a fraction
// (a retention can't pass 100%).
export function rangeFor(today: Decimal, series: Point[], accepted: AcceptedRange | null, fraction: boolean): LeverRange {
  if (accepted !== null) {
    return {
      low: accepted.low,
      high: accepted.high,
      origin: accepted.origin,
      source: accepted.source,
      confidence: accepted.origin === "benchmark" ? "medium" : "low",
      acceptedBy: accepted.acceptedBy,
      acceptedOn: accepted.acceptedOn,
    };
  }
  const first: Point | undefined = series[0];
  const last: Point | undefined = series[series.length - 1];
  if (first !== undefined && last !== undefined && series.length >= 2) {
    let low: Decimal = first.value;
    let high: Decimal = first.value;
    for (const point of series) {
      low = point.value.lessThan(low) ? point.value : low;
      high = point.value.greaterThan(high) ? point.value : high;
    }
    if (high.greaterThan(low)) {
      // "Tarumã operating figures (fictional), 2026-10" becomes "..., 2025-12
      // to 2026-10": the same source, for the months the range spans.
      const name: string = last.from.source.replace(/, \d{4}-\d{2}$/, "");
      const source: string = `${name}, ${first.month} to ${last.month}`;
      return { low: low, high: high, origin: "history", source: source, confidence: "high", acceptedBy: null, acceptedOn: null };
    }
  }
  const spread: Decimal = today.abs().times(DEFAULT_SPREAD);
  let low: Decimal = today.minus(spread);
  let high: Decimal = today.plus(spread);
  if (fraction) {
    low = low.lessThan(ZERO) ? ZERO : low;
    high = high.greaterThan(ONE) ? ONE : high;
  }
  return { low: low, high: high, origin: "default", source: "", confidence: "low", acceptedBy: null, acceptedOn: null };
}

// ---- Helpers ----

// The library's lever ids, in its order.
function leverIds(): LeverId[] {
  const ids: LeverId[] = [];
  for (const key of Object.keys(LEVERS)) {
    if (isLeverId(key)) {
      ids.push(key);
    }
  }
  return ids;
}

// The product's figures by month, oldest first.
function byMonth(inputs: MetricInput[]): [IsoMonth, Month][] {
  const grouped: Map<IsoMonth, Month> = new Map<IsoMonth, Month>();
  for (const input of inputs) {
    const month: Month = grouped.get(input.month) ?? new Map<MetricKey, MetricInput>();
    month.set(input.key, input);
    grouped.set(input.month, month);
  }
  const months: [IsoMonth, Month][] = Array.from(grouped.entries());
  months.sort((a: [IsoMonth, Month], b: [IsoMonth, Month]): number => a[0].localeCompare(b[0]));
  return months;
}
