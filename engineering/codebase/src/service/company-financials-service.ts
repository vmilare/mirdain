import type { DatabaseSync } from "node:sqlite";
import type { PnlLine } from "../domain/pnl-lines.ts";
import type { ProductLine } from "../model/company/statements.ts";
import { acceptedLines } from "./pnl-line-service.ts";
import { landingTargets } from "./feature-landing-service.ts";
import type { LineTarget } from "../model/company/financials.ts";
import type { IsoDate } from "../domain/assumption.ts";
import type { CompanyDetails } from "../domain/company-details.ts";
import type { Company, Feature, Product, User } from "../domain/portfolio.ts";
import type { CompanyValuation } from "../domain/valuation.ts";
import type { Wire } from "../io/wire.ts";
import { sensitivityGrid, valueAdded, valueCompany } from "../model/company/company-value.ts";
import type { CompanyValue, SensitivityGrid, ValueAdded } from "../model/company/company-value.ts";
import { aggregatePeriod, burnAnalysis, highlightsOf, monthsFromStatements, periodsOf } from "../model/company/financials.ts";
import type { BurnAnalysis, FinancialMonth, FinancialPeriod, Highlights, Period, PeriodKind } from "../model/company/financials.ts";
import { costsBeforeTax, featureImpact, lastMonthWithCash, PRO_FORMA_MONTHS, projectProForma, proFormaDrivers } from "../model/company/pro-forma.ts";
import type { ProductInputs } from "../model/engine/standard-product-tree.ts";
import type { FeatureImpact, FeatureLayer, ProFormaDrivers } from "../model/company/pro-forma.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { FeatureMonth } from "../model/sizing/feature-case.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import { SCENARIO_NAMES } from "../model/scenarios.ts";
import { readCompanyDetails } from "../storage/company-details.ts";
import { readLatestSignoff, readLatestStatements } from "../storage/company-setup.ts";
import type { ProfileSignoff, StatementsUpload } from "../storage/company-setup.ts";
import { readPitchVersions } from "../storage/pitch.ts";
import type { StoredPitchVersion } from "../storage/pitch.ts";
import { listFeatures, listProducts, readCompany, readFeature, readProduct } from "../storage/portfolio.ts";
import { listCurrentUsers } from "../storage/users.ts";
import { ConflictError } from "./errors.ts";
import { forecastVersion } from "./forecast-service.ts";
import type { PitchContent } from "./pitch-service.ts";
import { getSizing, runSizing } from "./sizing-service.ts";
import type { SizingResults } from "./sizing-service.ts";
import { standardTemplateValue } from "./lever-service.ts";
import { getCompanyValuation } from "./valuation-service.ts";

// The company's financials (PRD 02, R10 to R12; decision log 2026-12-03):
// the overview, the three statements by period, cash burn and runway, the
// pro forma with or without the features' cases, and what the company is
// worth on it. Every number comes from the model (src/model/company), from
// the statements Finance uploaded; this file only gathers the inputs.

// ---------- What every view starts from ----------

interface Actuals {
  upload: StatementsUpload;
  products: Product[];
  months: FinancialMonth[];
}

function readActuals(database: DatabaseSync): Actuals | null {
  const upload: StatementsUpload | null = readLatestStatements(database);
  if (upload === null) {
    return null;
  }
  const products: Product[] = existingProducts(database);
  const ids: string[] = products.map((product: Product): string => product.id);
  return { upload: upload, products: products, months: monthsFromStatements(upload.rows, ids) };
}

// The products sold today, then each product not sold yet whose case is in
// the forecast (PRD 08): its lines appear once its launch case is on.
function withForecastProducts(database: DatabaseSync, sold: Product[], cases: FeatureCase[]): Product[] {
  const products: Product[] = sold.slice();
  for (const item of cases) {
    const known: boolean = products.some((product: Product): boolean => product.id === item.feature.productId);
    const product: Product | null = known ? null : readProduct(database, item.feature.productId);
    if (product !== null) {
      products.push(product);
    }
  }
  return products;
}

function appliedCases(cases: FeatureCase[], applied: FeatureSelection[]): FeatureCase[] {
  return cases.filter((item: FeatureCase): boolean => applied.some((selection: FeatureSelection): boolean => selection.featureId === item.feature.featureId));
}

function existingProducts(database: DatabaseSync): Product[] {
  return listProducts(database).filter((product: Product): boolean => product.kind === "existing");
}

// Whose statements these are: the upload, and whether Finance signed it.
export interface StatementsSource {
  fileName: string;
  uploadedOn: IsoDate;
  uploadedBy: string;
  signed: { signedOn: IsoDate; signedBy: string } | null;
  // True when the signed profile is this upload's.
  signedIsLatest: boolean;
}

function sourceOf(database: DatabaseSync, upload: StatementsUpload): StatementsSource {
  const signoff: ProfileSignoff | null = readLatestSignoff(database);
  return {
    fileName: upload.fileName,
    uploadedOn: upload.uploadedOn,
    uploadedBy: upload.uploadedBy,
    signed: signoff === null ? null : { signedOn: signoff.signedOn, signedBy: signoff.signedBy },
    signedIsLatest: signoff !== null && signoff.statementsId === upload.id,
  };
}

// A product as the statements show it: its name and its own accepted
// P&L lines (founder, 2026-12-04), each under its type.
interface ProductName {
  id: string;
  name: string;
  ownLines: { id: string; name: string; category: ProductLine }[];
}

function namesOf(database: DatabaseSync, products: Product[]): ProductName[] {
  const accepted: PnlLine[] = acceptedLines(database);
  return products.map((product: Product): ProductName => ({
    id: product.id,
    name: product.name,
    ownLines: accepted
      .filter((line: PnlLine): boolean => line.productId === product.id)
      .map((line: PnlLine): ProductName["ownLines"][number] => ({ id: line.id, name: line.name, category: line.category })),
  }));
}

// The actual months and the pro forma without any feature: what the
// company's goals are checked on. Null before any statements.
export interface CompanyProjection {
  products: Product[];
  actuals: FinancialMonth[];
  drivers: ProFormaDrivers;
  baseline: FinancialMonth[];
}

export function companyProjection(database: DatabaseSync): CompanyProjection | null {
  const actuals: Actuals | null = readActuals(database);
  if (actuals === null) {
    return null;
  }
  const drivers: ProFormaDrivers | null = proFormaDrivers(actuals.months, STANDARD_INCOME_TAX_RATE);
  if (drivers === null) {
    return null;
  }
  return { products: actuals.products, actuals: actuals.months, drivers: drivers, baseline: projectProForma(actuals.months, drivers, [], PRO_FORMA_MONTHS) };
}

// The pro forma with some features' layers on top.
export function projectWith(projection: CompanyProjection, layers: FeatureLayer[]): FinancialMonth[] {
  return projectProForma(projection.actuals, projection.drivers, layers, PRO_FORMA_MONTHS);
}

// A feature's live case as a pro forma layer, in its base scenario; null
// when the case can't run yet (value sizing unfinished).
export function liveBaseLayer(database: DatabaseSync, featureId: string): FeatureLayer | null {
  try {
    const live: Wire<SizingResults> = JSON.parse(JSON.stringify(runSizing(database, featureId)));
    const rows: Wire<FeatureMonth>[] = live.scenarios.base.rows;
    const today: ProductInputs | null = getSizing(database, featureId).product;
    const feature: Feature | null = readFeature(database, featureId);
    const landing: { revenueLine: LineTarget; costLine: LineTarget } = landingTargets(database, featureId);
    return {
      featureId: featureId,
      productId: feature === null ? "" : feature.productId,
      revenueLine: landing.revenueLine,
      costLine: landing.costLine,
      months: layerMonths(rows, today?.incomeTaxRate ?? null),
      revenueTaxRate: today?.revenueTaxRate ?? null,
    };
  } catch (error: unknown) {
    if (error instanceof ConflictError) {
      return null;
    }
    throw error;
  }
}

// ---------- Overview ----------

export interface ActivityItem {
  kind: "statements-uploaded" | "profile-signed" | "valuation-set" | "pitch-frozen";
  date: IsoDate;
  by: string;
  // The feature's name, for a frozen pitch.
  subject: string | null;
}

export interface CompanyOverview {
  company: Company | null;
  details: CompanyDetails | null;
  team: User[];
  products: ProductName[];
  source: StatementsSource | null;
  highlights: Highlights | null;
  burn: BurnAnalysis | null;
  activity: ActivityItem[];
}

const ACTIVITY_ITEMS: number = 6;

// The pro forma's tax rate when the statements show no profit to tax: the
// standard template's, the same rate the feature cases then use.
const STANDARD_INCOME_TAX_RATE: Decimal = standardTemplateValue("incomeTaxRate") ?? decimalFromString("0.34");

export function getCompanyOverview(database: DatabaseSync): CompanyOverview {
  const actuals: Actuals | null = readActuals(database);
  return {
    company: readCompany(database),
    details: readCompanyDetails(database),
    team: listCurrentUsers(database),
    products: namesOf(database, existingProducts(database)),
    source: actuals === null ? null : sourceOf(database, actuals.upload),
    highlights: actuals === null ? null : highlightsOf(actuals.months),
    burn: actuals === null ? null : burnAnalysis(actuals.months),
    activity: recentActivity(database),
  };
}

// The latest things that changed the company's numbers, newest first.
function recentActivity(database: DatabaseSync): ActivityItem[] {
  const items: ActivityItem[] = [];
  const upload: StatementsUpload | null = readLatestStatements(database);
  if (upload !== null) {
    items.push({ kind: "statements-uploaded", date: upload.uploadedOn, by: upload.uploadedBy, subject: upload.fileName });
  }
  const signoff: ProfileSignoff | null = readLatestSignoff(database);
  if (signoff !== null) {
    items.push({ kind: "profile-signed", date: signoff.signedOn, by: signoff.signedBy, subject: null });
  }
  const valuation: CompanyValuation | null = getCompanyValuation(database).current;
  if (valuation !== null) {
    items.push({ kind: "valuation-set", date: valuation.setOn, by: valuation.setBy, subject: null });
  }
  for (const feature of allFeatures(database)) {
    for (const version of readPitchVersions(database, feature.id)) {
      items.push({ kind: "pitch-frozen", date: version.frozenOn, by: version.frozenBy, subject: feature.name });
    }
  }
  items.sort((a: ActivityItem, b: ActivityItem): number => b.date.localeCompare(a.date));
  return items.slice(0, ACTIVITY_ITEMS);
}

function allFeatures(database: DatabaseSync): Feature[] {
  const features: Feature[] = [];
  for (const product of listProducts(database)) {
    for (const feature of listFeatures(database, product.id)) {
      features.push(feature);
    }
  }
  return features;
}

// ---------- The statements by period ----------

export interface CompanyStatementsView {
  source: StatementsSource | null;
  products: ProductName[];
  kind: PeriodKind;
  periods: FinancialPeriod[];
}

export function getCompanyStatements(database: DatabaseSync, kind: PeriodKind): CompanyStatementsView {
  const actuals: Actuals | null = readActuals(database);
  if (actuals === null) {
    return { source: null, products: namesOf(database, existingProducts(database)), kind: kind, periods: [] };
  }
  return { source: sourceOf(database, actuals.upload), products: namesOf(database, actuals.products), kind: kind, periods: periodsFor(actuals.months, kind) };
}

function periodsFor(months: FinancialMonth[], kind: PeriodKind): FinancialPeriod[] {
  const periods: Period[] = periodsOf(
    months.map((month: FinancialMonth): string => month.month),
    kind,
  );
  return periods.map((period: Period): FinancialPeriod => aggregatePeriod(months, period));
}

// ---------- Cash burn and runway ----------

export interface CompanyBurnView {
  source: StatementsSource | null;
  burn: BurnAnalysis | null;
  // The pro forma without features: its last month with cash, and whether
  // cash runs out within it.
  proForma: { lastMonthWithCash: string | null; runsOut: boolean; months: number } | null;
}

export function getCompanyBurn(database: DatabaseSync): CompanyBurnView {
  const actuals: Actuals | null = readActuals(database);
  if (actuals === null) {
    return { source: null, burn: null, proForma: null };
  }
  const drivers: ProFormaDrivers | null = proFormaDrivers(actuals.months, STANDARD_INCOME_TAX_RATE);
  const projected: FinancialMonth[] = drivers === null ? [] : projectProForma(actuals.months, drivers, [], PRO_FORMA_MONTHS);
  const runs: { month: string | null; runsOut: boolean } = lastMonthWithCash(projected);
  return {
    source: sourceOf(database, actuals.upload),
    burn: burnAnalysis(actuals.months),
    proForma: projected.length === 0 ? null : { lastMonthWithCash: runs.month, runsOut: runs.runsOut, months: projected.length },
  };
}

// ---------- The features a pro forma can add ----------

// A feature whose case the model can run, and which version of it is
// used: in the forecast, the frozen version it joined with (core
// principle 4); elsewhere (the goals' review list), the newest frozen
// version or, before any, the live case.
export interface ProFormaFeature {
  featureId: string;
  name: string;
  productId: string;
  productName: string;
  source: "frozen" | "live";
  version: number | null;
  frozenOn: IsoDate | null;
}

// A feature switched on, in one of its scenarios.
export interface FeatureSelection {
  featureId: string;
  scenario: ScenarioName;
}

export interface FeatureCase {
  feature: ProFormaFeature;
  results: Wire<SizingResults>;
  // Where its money lands on its product's P&L (4B).
  landing: { revenueLine: LineTarget; costLine: LineTarget };
  // The tax rates the case ran with: on revenue (to gross up a product
  // with no statements) and on profit (to recover its costs before tax).
  revenueTaxRate: string | null;
  incomeTaxRate: string | null;
}

// The features in the company forecast (founder, 2026-12-04): the only
// ones Company projections can switch on, each with the frozen version it
// joined with.
export function forecastCases(database: DatabaseSync): FeatureCase[] {
  const cases: FeatureCase[] = [];
  // Every product, not only those sold today: a new product's launch case
  // brings the whole product into the company's P&L (PRD 08, R2).
  for (const product of listProducts(database)) {
    for (const feature of listFeatures(database, product.id)) {
      const found: FeatureCase | null = forecastCaseOf(database, feature, product);
      if (found !== null) {
        cases.push(found);
      }
    }
  }
  return cases;
}

// Every feature whose case can run, in the forecast or not: the goals ask
// for a PM's review before the pitch is frozen, so they look at all of
// them.
export function runnableCases(database: DatabaseSync): FeatureCase[] {
  const cases: FeatureCase[] = [];
  // Every product, not only those sold today: a new product's launch case
  // brings the whole product into the company's P&L (PRD 08, R2).
  for (const product of listProducts(database)) {
    for (const feature of listFeatures(database, product.id)) {
      const found: FeatureCase | null = caseOf(database, feature, product);
      if (found !== null) {
        cases.push(found);
      }
    }
  }
  return cases;
}

function forecastCaseOf(database: DatabaseSync, feature: Feature, product: Product): FeatureCase | null {
  const version: number | null = forecastVersion(database, feature.id);
  if (version === null) {
    return null;
  }
  const stored: StoredPitchVersion | undefined = readPitchVersions(database, feature.id).find((item: StoredPitchVersion): boolean => item.version === version);
  if (stored === undefined) {
    return null;
  }
  const content: Wire<PitchContent> = JSON.parse(stored.content);
  if (content.results === null) {
    return null;
  }
  const described: ProFormaFeature = { featureId: feature.id, name: feature.name, productId: product.id, productName: product.name, source: "frozen", version: stored.version, frozenOn: stored.frozenOn };
  return {
    feature: described,
    results: content.results,
    landing: landingTargets(database, feature.id),
    revenueTaxRate: content.sizing.product?.revenueTaxRate ?? null,
    incomeTaxRate: content.sizing.product?.incomeTaxRate ?? null,
  };
}

function caseOf(database: DatabaseSync, feature: Feature, product: Product): FeatureCase | null {
  const base: Omit<ProFormaFeature, "source" | "version" | "frozenOn"> = { featureId: feature.id, name: feature.name, productId: product.id, productName: product.name };
  const versions: StoredPitchVersion[] = readPitchVersions(database, feature.id);
  const newest: StoredPitchVersion | undefined = versions[versions.length - 1];
  if (newest !== undefined) {
    const content: Wire<PitchContent> = JSON.parse(newest.content);
    if (content.results !== null) {
      return {
        feature: { ...base, source: "frozen", version: newest.version, frozenOn: newest.frozenOn },
        results: content.results,
        landing: landingTargets(database, feature.id),
        revenueTaxRate: content.sizing.product?.revenueTaxRate ?? null,
        incomeTaxRate: content.sizing.product?.incomeTaxRate ?? null,
      };
    }
  }
  try {
    const live: Wire<SizingResults> = JSON.parse(JSON.stringify(runSizing(database, feature.id)));
    return {
      feature: { ...base, source: "live", version: null, frozenOn: null },
      results: live,
      landing: landingTargets(database, feature.id),
      revenueTaxRate: getSizing(database, feature.id).product?.revenueTaxRate.toString() ?? null,
      incomeTaxRate: getSizing(database, feature.id).product?.incomeTaxRate.toString() ?? null,
    };
  } catch (error: unknown) {
    // A case that can't run yet (value sizing unfinished) isn't offered.
    if (error instanceof ConflictError) {
      return null;
    }
    throw error;
  }
}

// A selected case's months, as the model's decimals.
export function layerOf(found: FeatureCase, scenario: ScenarioName): FeatureLayer {
  const rows: Wire<FeatureMonth>[] = found.results.scenarios[scenario].rows;
  return {
    featureId: found.feature.featureId,
    productId: found.feature.productId,
    revenueLine: found.landing.revenueLine,
    costLine: found.landing.costLine,
    months: layerMonths(rows, found.incomeTaxRate === null ? null : decimalFromString(found.incomeTaxRate)),
    revenueTaxRate: found.revenueTaxRate === null ? null : decimalFromString(found.revenueTaxRate),
  };
}

// Each month's net revenue and its costs before tax (costsBeforeTax):
// the case's own cost lines and what it moves in the product's costs.
// Without the case's tax rate, only its own cost lines.
function layerMonths(rows: Wire<FeatureMonth>[], incomeTaxRate: Decimal | null): FeatureLayer["months"] {
  const months: FeatureLayer["months"] = [];
  for (const row of rows) {
    const netRevenue: Decimal = decimalFromString(row.incrementalNetRevenue);
    const ownCosts: Decimal = decimalFromString(row.featureCosts);
    const costs: Decimal = incomeTaxRate === null ? ownCosts : costsBeforeTax(netRevenue, decimalFromString(row.netImpact), incomeTaxRate, ownCosts);
    months.push({ netRevenue: netRevenue, costs: costs });
  }
  return months;
}

// Keeps only selections of features that can run, each once.
export function layersFor(cases: FeatureCase[], selections: FeatureSelection[]): { layers: FeatureLayer[]; applied: FeatureSelection[] } {
  const layers: FeatureLayer[] = [];
  const applied: FeatureSelection[] = [];
  for (const selection of selections) {
    const found: FeatureCase | undefined = cases.find((item: FeatureCase): boolean => item.feature.featureId === selection.featureId);
    const already: boolean = applied.some((item: FeatureSelection): boolean => item.featureId === selection.featureId);
    if (found !== undefined && !already && SCENARIO_NAMES.includes(selection.scenario)) {
      layers.push(layerOf(found, selection.scenario));
      applied.push(selection);
    }
  }
  return { layers: layers, applied: applied };
}

// "pix-chatbot:base,other:optimistic" → the selections. Unknown scenarios
// are dropped; unknown features are dropped later, against the cases.
export function parseSelections(text: string): FeatureSelection[] {
  const selections: FeatureSelection[] = [];
  for (const part of text.split(",")) {
    const [featureId, scenario] = part.split(":");
    const known: ScenarioName | undefined = SCENARIO_NAMES.find((name: ScenarioName): boolean => name === scenario);
    if (featureId !== undefined && featureId.trim() !== "" && known !== undefined) {
      selections.push({ featureId: featureId.trim(), scenario: known });
    }
  }
  return selections;
}

// ---------- Pro forma ----------

export interface ProFormaView {
  source: StatementsSource | null;
  products: ProductName[];
  features: ProFormaFeature[];
  applied: FeatureSelection[];
  drivers: ProFormaDrivers | null;
  kind: PeriodKind;
  // The projected periods with the applied features, and without any.
  periods: FinancialPeriod[];
  baseline: FinancialPeriod[];
  // The last actual period of the same kind, for comparison.
  lastActual: FinancialPeriod | null;
  // What the applied features change, per projected twelve months.
  impact: FeatureImpact[];
  runway: { withFeatures: CashOutlook; baseline: CashOutlook } | null;
}

export interface CashOutlook {
  lastMonthWithCash: string | null;
  runsOut: boolean;
  lowestCash: string | null;
}

export function getProForma(database: DatabaseSync, selections: FeatureSelection[], kind: PeriodKind): ProFormaView {
  const cases: FeatureCase[] = forecastCases(database);
  const features: ProFormaFeature[] = cases.map((item: FeatureCase): ProFormaFeature => item.feature);
  const actuals: Actuals | null = readActuals(database);
  const drivers: ProFormaDrivers | null = actuals === null ? null : proFormaDrivers(actuals.months, STANDARD_INCOME_TAX_RATE);
  if (actuals === null || drivers === null) {
    return { source: null, products: namesOf(database, existingProducts(database)), features: features, applied: [], drivers: null, kind: kind, periods: [], baseline: [], lastActual: null, impact: [], runway: null };
  }
  const chosen: { layers: FeatureLayer[]; applied: FeatureSelection[] } = layersFor(cases, selections);
  const withFeatures: FinancialMonth[] = projectProForma(actuals.months, drivers, chosen.layers, PRO_FORMA_MONTHS);
  const baseline: FinancialMonth[] = projectProForma(actuals.months, drivers, [], PRO_FORMA_MONTHS);
  const actualPeriods: FinancialPeriod[] = periodsFor(actuals.months, kind);
  return {
    source: sourceOf(database, actuals.upload),
    products: namesOf(database, withForecastProducts(database, actuals.products, appliedCases(cases, chosen.applied))),
    features: features,
    applied: chosen.applied,
    drivers: drivers,
    kind: kind,
    periods: periodsFor(withFeatures, kind),
    baseline: periodsFor(baseline, kind),
    lastActual: actualPeriods[actualPeriods.length - 1] ?? null,
    impact: chosen.applied.length === 0 ? [] : featureImpact(periodsFor(withFeatures, "ltm"), periodsFor(baseline, "ltm")),
    runway: { withFeatures: outlookOf(withFeatures), baseline: outlookOf(baseline) },
  };
}

// When cash runs out under this pro forma, and its lowest month.
function outlookOf(projected: FinancialMonth[]): CashOutlook {
  const runs: { month: string | null; runsOut: boolean } = lastMonthWithCash(projected);
  let lowestMonth: string | null = null;
  let lowestCash: Decimal | null = null;
  for (const month of projected) {
    const cash: Decimal | undefined = month.company.cashAtMonthEnd;
    if (cash !== undefined && (lowestCash === null || cash.lessThan(lowestCash))) {
      lowestCash = cash;
      lowestMonth = month.month;
    }
  }
  return { lastMonthWithCash: runs.month, runsOut: runs.runsOut, lowestCash: lowestMonth };
}

// ---------- Valuation ----------

export interface CompanyValueView {
  source: StatementsSource | null;
  features: ProFormaFeature[];
  applied: FeatureSelection[];
  settings: CompanyValuation | null;
  // null until the statements are uploaded and the settings set.
  baseline: CompanyValue | null;
  withFeatures: CompanyValue | null;
  added: ValueAdded | null;
  sensitivity: SensitivityGrid | null;
  horizonMonths: number;
}

export function getCompanyValue(database: DatabaseSync, selections: FeatureSelection[]): CompanyValueView {
  const cases: FeatureCase[] = forecastCases(database);
  const features: ProFormaFeature[] = cases.map((item: FeatureCase): ProFormaFeature => item.feature);
  const settings: CompanyValuation | null = getCompanyValuation(database).current;
  const actuals: Actuals | null = readActuals(database);
  const drivers: ProFormaDrivers | null = actuals === null ? null : proFormaDrivers(actuals.months, STANDARD_INCOME_TAX_RATE);
  const empty: CompanyValueView = { source: null, features: features, applied: [], settings: settings, baseline: null, withFeatures: null, added: null, sensitivity: null, horizonMonths: PRO_FORMA_MONTHS };
  if (actuals === null || drivers === null) {
    return empty;
  }
  const chosen: { layers: FeatureLayer[]; applied: FeatureSelection[] } = layersFor(cases, selections);
  const source: StatementsSource = sourceOf(database, actuals.upload);
  if (settings === null) {
    return { ...empty, source: source, applied: chosen.applied };
  }
  const baseline: FinancialMonth[] = projectProForma(actuals.months, drivers, [], PRO_FORMA_MONTHS);
  const withFeatures: FinancialMonth[] = projectProForma(actuals.months, drivers, chosen.layers, PRO_FORMA_MONTHS);
  const baselineValue: CompanyValue = valueCompany(actuals.months, baseline, settings);
  const withFeaturesValue: CompanyValue = valueCompany(actuals.months, withFeatures, settings);
  return {
    source: source,
    features: features,
    applied: chosen.applied,
    settings: settings,
    baseline: baselineValue,
    withFeatures: withFeaturesValue,
    added: valueAdded(withFeaturesValue, baselineValue),
    sensitivity: sensitivityGrid(actuals.months, withFeatures, settings),
    horizonMonths: PRO_FORMA_MONTHS,
  };
}
