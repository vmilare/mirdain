import type { DatabaseSync } from "node:sqlite";
import type { MetricCardName } from "../domain/portfolio.ts";
import type { IsoMonth, MetricInput, MetricKey } from "../domain/portfolio.ts";
import { ModelInputError } from "../model/checks.ts";
import { decimalFromInteger } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import {
  averageActiveUsers,
  customerAcquisitionCost,
  marginPerActiveUser,
  monthlyRetention,
  predictedLtv,
  revenuePerActiveUser,
  STANDARD_DISCOUNT_RATE,
  STANDARD_LTV_HORIZON_MONTHS,
} from "../model/metrics.ts";
import { readProduct } from "../storage/portfolio.ts";
import { readCurrentMetricInputs } from "../storage/product-metrics.ts";
import { NotFoundError } from "./errors.ts";

// A product's metrics for its latest month (PRD 01, R5 as revised; decision
// log 2026-11-18). New users, churned users and NPS are shown as entered;
// revenue per user, LTV and CAC are computed by the model. This service only
// picks the figures and says which are missing: every number comes from
// src/model/metrics.ts (core principle 1).

// Defined in the domain since the brief names them too; exported from here
// as well, where the screens already import it.
export type { MetricCardName };

// What a card can say it was computed from: the month's figures, plus the
// figures derived from them on the way.
export type MetricDetailName =
  | MetricKey
  | "activeAtStart"
  | "averageActiveUsers"
  | "margin"
  | "retention"
  | "discountRate"
  | "horizonMonths";

export interface MetricDetail {
  name: MetricDetailName;
  value: Decimal;
}

export interface MetricCard {
  name: MetricCardName;
  kind: "entered" | "computed";
  // null when an input is missing or the model refused it.
  value: Decimal | null;
  // Where an entered figure came from; null for a computed one.
  source: string | null;
  // The inputs the value was computed from, in the formula's order.
  details: MetricDetail[];
  // Inputs this month doesn't have (PRD 01: a gap is shown, never hidden).
  missing: MetricDetailName[];
  // The model's reason, when it refused the inputs (e.g. no new users).
  problem: string | null;
}

export interface ProductMetrics {
  // The latest month with any figure; null when there are none.
  month: IsoMonth | null;
  cards: MetricCard[];
}

// One month's figures by key.
type MonthFigures = Map<MetricKey, MetricInput>;

// Looks up one figure a computation needs; it's always there, since a card
// with a missing input is never computed.
type Lookup = (detail: MetricDetailName) => Decimal;

// What a computation returns: the value, plus the figures it derived on the
// way (the average base, the margin…) for the card to show.
interface ComputedValue {
  value: Decimal;
  extra: MetricDetail[];
}

interface Gathered {
  details: MetricDetail[];
  missing: MetricDetailName[];
}

export function getProductMetrics(database: DatabaseSync, productId: string): ProductMetrics {
  if (readProduct(database, productId) === null) {
    throw new NotFoundError(`No product "${productId}"`);
  }
  const byMonth: Map<IsoMonth, MonthFigures> = groupByMonth(readCurrentMetricInputs(database, productId));
  const months: IsoMonth[] = Array.from(byMonth.keys()).sort();
  const latest: IsoMonth | undefined = months[months.length - 1];
  if (latest === undefined) {
    return { month: null, cards: [] };
  }
  const now: MonthFigures = byMonth.get(latest) ?? new Map<MetricKey, MetricInput>();
  // The month before, for the base at the start of this month.
  const before: MonthFigures = byMonth.get(months[months.length - 2] ?? "") ?? new Map<MetricKey, MetricInput>();
  const activeAtStart: Decimal | null = before.get("activeUsers")?.value ?? null;

  return {
    month: latest,
    cards: [
      enteredCard("newUsers", now),
      enteredCard("churnedUsers", now),
      enteredCard("nps", now),
      revenuePerUserCard(now, activeAtStart),
      ltvCard(now, activeAtStart),
      cacCard(now),
    ],
  };
}

function groupByMonth(inputs: MetricInput[]): Map<IsoMonth, MonthFigures> {
  const byMonth: Map<IsoMonth, MonthFigures> = new Map<IsoMonth, MonthFigures>();
  for (const input of inputs) {
    const figures: MonthFigures = byMonth.get(input.month) ?? new Map<MetricKey, MetricInput>();
    figures.set(input.key, input);
    byMonth.set(input.month, figures);
  }
  return byMonth;
}

function enteredCard(name: "newUsers" | "churnedUsers" | "nps", now: MonthFigures): MetricCard {
  const input: MetricInput | undefined = now.get(name);
  if (input === undefined) {
    return { name: name, kind: "entered", value: null, source: null, details: [], missing: [name], problem: null };
  }
  return { name: name, kind: "entered", value: input.value, source: input.source, details: [], missing: [], problem: null };
}

// Collects the named figures; the ones the month lacks go into `missing`.
function gather(names: MetricDetailName[], available: Map<MetricDetailName, Decimal>): Gathered {
  const details: MetricDetail[] = [];
  const missing: MetricDetailName[] = [];
  for (const name of names) {
    const value: Decimal | undefined = available.get(name);
    if (value === undefined) {
      missing.push(name);
    } else {
      details.push({ name: name, value: value });
    }
  }
  return { details: details, missing: missing };
}

function figuresOf(now: MonthFigures, activeAtStart: Decimal | null): Map<MetricDetailName, Decimal> {
  const available: Map<MetricDetailName, Decimal> = new Map<MetricDetailName, Decimal>();
  for (const [key, input] of now) {
    available.set(key, input.value);
  }
  if (activeAtStart !== null) {
    available.set("activeAtStart", activeAtStart);
  }
  return available;
}

// Runs one computation; a refusal by the model becomes the card's problem.
function computedCard(
  name: MetricCardName,
  needed: MetricDetailName[],
  available: Map<MetricDetailName, Decimal>,
  compute: (value: Lookup) => ComputedValue,
): MetricCard {
  const gathered: Gathered = gather(needed, available);
  const card: MetricCard = { name: name, kind: "computed", value: null, source: null, details: gathered.details, missing: gathered.missing, problem: null };
  if (gathered.missing.length > 0) {
    return card;
  }
  try {
    const result: ComputedValue = compute((detail: MetricDetailName): Decimal => requireDetail(available, detail));
    card.value = result.value;
    card.details = gathered.details.concat(result.extra);
  } catch (error: unknown) {
    if (!(error instanceof ModelInputError)) {
      throw error;
    }
    card.problem = error.message;
  }
  return card;
}

function requireDetail(available: Map<MetricDetailName, Decimal>, name: MetricDetailName): Decimal {
  const value: Decimal | undefined = available.get(name);
  if (value === undefined) {
    throw new Error(`Detail "${name}" was gathered but is missing`);
  }
  return value;
}

function revenuePerUserCard(now: MonthFigures, activeAtStart: Decimal | null): MetricCard {
  return computedCard("revenuePerUser", ["revenue", "activeAtStart", "activeUsers"], figuresOf(now, activeAtStart), (value: Lookup): ComputedValue => {
    const average: Decimal = averageActiveUsers(value("activeAtStart"), value("activeUsers"));
    return { value: revenuePerActiveUser(value("revenue"), average), extra: [{ name: "averageActiveUsers", value: average }] };
  });
}

function ltvCard(now: MonthFigures, activeAtStart: Decimal | null): MetricCard {
  const needed: MetricDetailName[] = ["revenue", "costToServe", "churnedUsers", "activeAtStart", "activeUsers"];
  return computedCard("ltv", needed, figuresOf(now, activeAtStart), (value: Lookup): ComputedValue => {
    const average: Decimal = averageActiveUsers(value("activeAtStart"), value("activeUsers"));
    const margin: Decimal = marginPerActiveUser(value("revenue"), value("costToServe"), average);
    const retention: Decimal = monthlyRetention(value("churnedUsers"), value("activeAtStart"));
    return {
      value: predictedLtv(margin, retention, STANDARD_DISCOUNT_RATE, STANDARD_LTV_HORIZON_MONTHS),
      extra: [
        { name: "margin", value: margin },
        { name: "retention", value: retention },
        { name: "discountRate", value: STANDARD_DISCOUNT_RATE },
        { name: "horizonMonths", value: decimalFromInteger(STANDARD_LTV_HORIZON_MONTHS) },
      ],
    };
  });
}

function cacCard(now: MonthFigures): MetricCard {
  return computedCard("cac", ["acquisitionSpend", "newUsers"], figuresOf(now, null), (value: Lookup): ComputedValue => {
    return { value: customerAcquisitionCost(value("acquisitionSpend"), value("newUsers")), extra: [] };
  });
}
