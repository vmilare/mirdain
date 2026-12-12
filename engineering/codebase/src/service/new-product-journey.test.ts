import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import { writeDemoStatements } from "../../demo/taruma-statements.ts";
import type { Confidence } from "../domain/assumption.ts";
import type { LeverId } from "../domain/levers.ts";
import type { Product, User } from "../domain/portfolio.ts";
import type { FinancialPeriod } from "../model/company/financials.ts";
import { decimalFromString, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { ScenarioValues } from "../model/sizing/feature-case.ts";
import { openDatabase } from "../storage/database.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { rejectSuggestion } from "./inbox-service.ts";
import { saveBriefAnswer, saveTargetMetrics } from "./brief-service.ts";
import { getProForma, parseSelections } from "./company-financials-service.ts";
import type { ProFormaView } from "./company-financials-service.ts";
import { uploadStatements } from "./company-setup-service.ts";
import { ConflictError, ForbiddenError } from "./errors.ts";
import { addToForecast } from "./forecast-service.ts";
import { advanceFeature, checkCurrentStep } from "./journey-service.ts";
import { getLaunchPlan, setLaunchPlanValue } from "./launch-plan-service.ts";
import type { LaunchPlanView } from "./launch-plan-service.ts";
import { getLeverMap } from "./lever-map-service.ts";
import { getProductPnl } from "./product-overview-service.ts";
import type { ProductPnl } from "./product-overview-service.ts";
import { freezePitch } from "./pitch-service.ts";
import type { PitchView } from "./pitch-service.ts";
import { addHypotheticalProduct, getFeature, getPortfolio } from "./portfolio-service.ts";
import type { ProductSummary } from "./portfolio-service.ts";
import { runSizing, setCostLine, setFactorValues, setRollout, sizingGaps } from "./sizing-service.ts";
import type { SizingResults, SizingView } from "./sizing-service.ts";

// A new product's journey from a zero baseline (PRD 08, R2), end to end on
// the demo: its launch case at the brief, the launch plan, the value
// drivers ranked on it, value sizing from zero, the pitch frozen, and the
// product in the company forecast with its own P&L lines.

const TODAY: string = "2026-12-04";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const CARLA: User = { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

// A fictional plan: an investments account that keeps a share of the yield.
const PLAN: [LeverId, string][] = [
  ["newUsersPerMonth", "15000"],
  ["monthlyRetention", "0.98"],
  ["retentionTrendPerMonth", "0"],
  ["averageBalancePerUser", "3000"],
  ["monthlyYieldKeptOnBalances", "0.006"],
  ["cardSpendPerUser", "0"],
  ["interchangeRate", "0"],
  ["costToServePerUser", "3"],
  ["customerAcquisitionCost", "40"],
  ["fixedCostsPerMonth", "600000"],
];

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "new-product-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  await writeDemoStatements(join(folder, "statements.xlsx"));
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function d(text: string): Decimal {
  return decimalFromString(text);
}

function same(text: string): ScenarioValues {
  return { pessimistic: d(text), base: d(text), optimistic: d(text) };
}

// The new product and its launch case's id.
function newProduct(): { product: Product; launch: string } {
  const product: Product = addHypotheticalProduct(database, { name: "Investments", description: "An investments account in the app" }, ANA, TODAY);
  const summary: ProductSummary | undefined = getPortfolio(database).products.find((item: ProductSummary): boolean => item.product.id === product.id);
  const launch: string | undefined = summary?.features[0]?.feature.id;
  if (launch === undefined) {
    throw new Error("The new product has no launch case");
  }
  return { product: product, launch: launch };
}

function finishBrief(launch: string): void {
  saveBriefAnswer(database, launch, "customer", "Account holders with idle balances", ANA, TODAY);
  saveBriefAnswer(database, launch, "need", "Earn on their savings without leaving the app", ANA, TODAY);
  saveBriefAnswer(database, launch, "value", "One tap from the account to an investment", ANA, TODAY);
  saveBriefAnswer(database, launch, "ask", "A squad for six months", ANA, TODAY);
  saveTargetMetrics(database, launch, ["newUsers"], ANA, TODAY);
  advanceFeature(database, launch, ANA, TODAY);
  // The brief's goal proposes a driver (more new customers). A launch runs
  // on its plan, so the PM turns it down here; moving it is optional.
  const initiativeId: string = getFeature(database, launch).feature.initiativeId;
  for (const suggestion of listSuggestions(database, initiativeId, "pending")) {
    rejectSuggestion(database, suggestion.id, "Ana Souza", TODAY);
  }
}

function enterPlan(productId: string, confidence: Confidence = "low"): void {
  for (const [lever, value] of PLAN) {
    setLaunchPlanValue(database, productId, lever, { value: d(value), source: "Analogue: a peer's investments launch (fictional)", confidence: confidence }, ANA, TODAY);
  }
}

function sizeLaunch(launch: string): void {
  setRollout(database, launch, { launchMonth: 3, adoptionMonths: 6, reason: "Two months to build, six to reach the plan" }, ANA, TODAY);
  setCostLine(
    database,
    launch,
    { id: null, name: "Squad", kind: "monthly", frame: { factors: [{ id: "amount", name: "Squad", unit: "brl", why: "" }] }, month: null, endMonth: null, reason: "" },
    ANA,
    TODAY,
  );
  setFactorValues(database, launch, { kind: "cost", id: "squad" }, "amount", { values: same("250000"), confidence: "high", reason: "Payroll", cites: [] }, ANA, TODAY);
}

describe("a new product's launch plan", (): void => {
  it("starts empty; the value drivers wait for it instead of a confirmed driver", (): void => {
    const { product, launch } = newProduct();
    finishBrief(launch);
    expect(getLaunchPlan(database, product.id).missing).toHaveLength(PLAN.length);
    expect(checkCurrentStep(database, launch).blockers).toEqual([{ kind: "launch-plan", count: PLAN.length }]);
    expect(getLeverMap(database, launch).result).toBeNull();
  });

  it("ranks the value drivers on the plan once it's complete, and keeps each value's history", (): void => {
    const { product, launch } = newProduct();
    finishBrief(launch);
    enterPlan(product.id);
    setLaunchPlanValue(database, product.id, "newUsersPerMonth", { value: d("18000"), source: "Revised after a survey", confidence: "medium" }, ANA, TODAY);
    const plan: LaunchPlanView = getLaunchPlan(database, product.id);
    expect(plan.missing).toEqual([]);
    expect(plan.rows[0]?.current?.value.toString()).toBe("18000");
    expect(plan.rows[0]?.history).toHaveLength(1);
    expect(checkCurrentStep(database, launch).blockers).toEqual([]);
    const map: ReturnType<typeof getLeverMap> = getLeverMap(database, launch);
    expect(map.fromZero).toBe(true);
    expect(map.result).not.toBeNull();
    expect(map.ranked.length).toBeGreaterThan(0);
  });

  it("is the product team's, checked, and only for a product not sold yet", (): void => {
    const { product } = newProduct();
    expect((): LaunchPlanView => setLaunchPlanValue(database, product.id, "newUsersPerMonth", { value: d("1"), source: "Guess", confidence: "low" }, CARLA, TODAY)).toThrow(ForbiddenError);
    expect((): LaunchPlanView => setLaunchPlanValue(database, product.id, "monthlyRetention", { value: d("1.2"), source: "Guess", confidence: "low" }, ANA, TODAY)).toThrow();
    expect((): LaunchPlanView => setLaunchPlanValue(database, "digital-account", "newUsersPerMonth", { value: d("1"), source: "Guess", confidence: "low" }, ANA, TODAY)).toThrow(ConflictError);
  });
});

describe("a new product's launch case", (): void => {
  it("sizes from zero: no revenue before launch, the plan after, with no driver needed", (): void => {
    const { product, launch } = newProduct();
    finishBrief(launch);
    enterPlan(product.id);
    advanceFeature(database, launch, ANA, TODAY);
    sizeLaunch(launch);
    expect(sizingGaps(database, launch)).toEqual([]);
    const results: SizingResults = runSizing(database, launch);
    const rows: SizingResults["scenarios"]["base"]["rows"] = results.scenarios.base.rows;
    expect(rows[0]?.incrementalNetRevenue.isZero()).toBe(true);
    expect(rows[1]?.incrementalNetRevenue.isZero()).toBe(true);
    expect(rows[2]?.incrementalNetRevenue.greaterThan(ZERO)).toBe(true);
    // Before launch, only the squad: R$ 250,000 a month, less the tax credit.
    expect(rows[0]?.netImpact.lessThan(ZERO)).toBe(true);
    expect(results.scenarios.base.netImpactAtHorizon.greaterThan(ZERO)).toBe(true);
  });

  it("joins the company forecast after its pitch, and its money lands on the new product's lines", async (): Promise<void> => {
    const { product, launch } = newProduct();
    finishBrief(launch);
    enterPlan(product.id);
    advanceFeature(database, launch, ANA, TODAY);
    sizeLaunch(launch);
    advanceFeature(database, launch, ANA, TODAY);
    const frozen: PitchView = freezePitch(database, launch, ANA, TODAY);
    expect(frozen.frozen).toHaveLength(1);
    addToForecast(database, launch, ANA, TODAY);
    await uploadStatements(database, readFileSync(join(folder, "statements.xlsx")), "statements.xlsx", CARLA, TODAY);
    const view: ProFormaView = getProForma(database, parseSelections(`${launch}:base`), "year");
    expect(view.applied).toEqual([{ featureId: launch, scenario: "base" }]);
    let gross: Decimal = ZERO;
    let taxes: Decimal = ZERO;
    for (const period of view.periods) {
      const lines: FinancialPeriod["products"][number] | undefined = period.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === product.id);
      gross = gross.plus(lines?.lines.grossRevenue ?? ZERO);
      taxes = taxes.plus(lines?.lines.revenueTaxes ?? ZERO);
    }
    expect(gross.greaterThan(ZERO)).toBe(true);
    // Grossed up at the rate its case ran with (the standard 11.25%): it
    // has no statements of its own.
    expect(taxes.dividedBy(gross).toFixed(4)).toBe("0.1125");
    expect(view.products.map((item: ProFormaView["products"][number]): string => item.id)).toContain(product.id);
    // All of the plan's costs come in, not only the squad: the company's
    // profit before tax moves by the case's, net impact ÷ (1 − 34%).
    const off: ProFormaView = getProForma(database, [], "year");
    let change: Decimal = ZERO;
    for (let index: number = 0; index < view.periods.length; index++) {
      change = change.plus(view.periods[index]?.company.operatingProfit ?? ZERO).minus(off.periods[index]?.company.operatingProfit ?? ZERO);
    }
    const results: SizingResults = runSizing(database, launch);
    const beforeTax: Decimal = results.scenarios.base.netImpactAtHorizon.dividedBy(d("0.66"));
    expect(change.toFixed(2)).toBe(beforeTax.toFixed(2));
    // Its own P&L: the three projected years, from its launch case.
    const pnl: ProductPnl = getProductPnl(database, product.id);
    expect(pnl.columns.length).toBeGreaterThan(0);
    expect(pnl.columns.every((column: ProductPnl["columns"][number]): boolean => column.projected)).toBe(true);
  });
});

// Keeps the import used when the sizing view's type is read in a test.
export type { SizingView };
