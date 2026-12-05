import type { DatabaseSync } from "node:sqlite";
import type { Feature } from "../domain/portfolio.ts";
import type { PnlLine } from "../domain/pnl-lines.ts";
import type { Wire } from "../io/wire.ts";
import type { LineTarget } from "../model/company/financials.ts";
import { caseOnLines } from "../model/company/pro-forma.ts";
import type { CaseOnLines, ProductDrivers } from "../model/company/pro-forma.ts";
import type { ProductLine } from "../model/company/statements.ts";
import { decimalFromString, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { SCENARIO_NAMES } from "../model/scenarios.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import type { FeatureMonth } from "../model/sizing/feature-case.ts";
import { readLines } from "../storage/pnl-lines.ts";
import { readFeature, readProduct } from "../storage/portfolio.ts";
import { companyProjection } from "./company-financials-service.ts";
import type { CompanyProjection } from "./company-financials-service.ts";
import { landingTargets } from "./feature-landing-service.ts";
import type { PitchContent } from "./pitch-service.ts";

// The case on its product's own P&L lines, for the pitch's workbook
// (PRD 06, R4): where its money lands today, by year and scenario, by the
// same rules as Company projections, so the workbook and the projections
// show the same figures. The landing is the product team's current
// choice, not part of the frozen version.

export interface LineName {
  category: ProductLine;
  // The product's own line; null for the standard line of the type.
  name: string | null;
}

export interface YearOnLines {
  year: number;
  grossRevenue: Decimal;
  revenueTaxes: Decimal;
  costs: Decimal;
  netImpact: Decimal;
}

export interface PitchLines {
  productName: string;
  revenueLine: LineName;
  costLine: LineName;
  revenueTaxRate: Decimal;
  // "statements": the product's own rate from the uploaded statements;
  // "case": the rate the case ran with (a product with no statements).
  rateFrom: "statements" | "case";
  years: Record<ScenarioName, YearOnLines[]>;
}

const MONTHS_A_YEAR: number = 12;

export function pitchLines(database: DatabaseSync, featureId: string, content: Wire<PitchContent>): PitchLines | null {
  const feature: Feature | null = readFeature(database, featureId);
  if (content.results === null || feature === null) {
    return null;
  }
  const own: PnlLine[] = readLines(database).filter((line: PnlLine): boolean => line.productId === feature.productId);
  const targets: { revenueLine: LineTarget; costLine: LineTarget } = landingTargets(database, featureId);
  const statementsRate: Decimal | null = rateFromStatements(database, feature.productId);
  const caseRate: string | null = content.sizing.product?.revenueTaxRate ?? null;
  const revenueTaxRate: Decimal = statementsRate ?? (caseRate === null ? ZERO : decimalFromString(caseRate));
  const incomeText: string | null = content.sizing.product?.incomeTaxRate ?? null;
  const incomeTaxRate: Decimal | null = incomeText === null ? null : decimalFromString(incomeText);
  const years: Record<ScenarioName, YearOnLines[]> = { pessimistic: [], base: [], optimistic: [] };
  for (const name of SCENARIO_NAMES) {
    years[name] = yearsOf(content.results.scenarios[name].rows, revenueTaxRate, incomeTaxRate);
  }
  return {
    productName: readProduct(database, feature.productId)?.name ?? feature.productId,
    revenueLine: nameOf(targets.revenueLine, own),
    costLine: nameOf(targets.costLine, own),
    revenueTaxRate: revenueTaxRate,
    rateFrom: statementsRate === null ? "case" : "statements",
    years: years,
  };
}

function rateFromStatements(database: DatabaseSync, productId: string): Decimal | null {
  const projection: CompanyProjection | null = companyProjection(database);
  const product: ProductDrivers | undefined = projection?.drivers.products.find((item: ProductDrivers): boolean => item.productId === productId);
  return product?.revenueTaxRate.value ?? null;
}

// Twelve months a year, from the case's first month.
function yearsOf(rows: Wire<FeatureMonth>[], revenueTaxRate: Decimal, incomeTaxRate: Decimal | null): YearOnLines[] {
  const years: YearOnLines[] = [];
  for (let index: number = 0; index < rows.length; index++) {
    const row: Wire<FeatureMonth> | undefined = rows[index];
    if (row === undefined) {
      continue;
    }
    const year: number = Math.floor(index / MONTHS_A_YEAR) + 1;
    if (years.length < year) {
      years.push({ year: year, grossRevenue: ZERO, revenueTaxes: ZERO, costs: ZERO, netImpact: ZERO });
    }
    const month: CaseOnLines = caseOnLines(decimalFromString(row.incrementalNetRevenue), decimalFromString(row.netImpact), decimalFromString(row.featureCosts), revenueTaxRate, incomeTaxRate);
    const total: YearOnLines | undefined = years[year - 1];
    if (total !== undefined) {
      total.grossRevenue = total.grossRevenue.plus(month.grossRevenue);
      total.revenueTaxes = total.revenueTaxes.plus(month.revenueTaxes);
      total.costs = total.costs.plus(month.costs);
      total.netImpact = total.netImpact.plus(decimalFromString(row.netImpact));
    }
  }
  return years;
}

function nameOf(target: LineTarget, own: PnlLine[]): LineName {
  const line: PnlLine | undefined = target.lineId === null ? undefined : own.find((item: PnlLine): boolean => item.id === target.lineId);
  return { category: target.category, name: line?.name ?? null };
}
