import type { DatabaseSync } from "node:sqlite";
import type { Confidence } from "../src/domain/assumption.ts";
import type { LeverId } from "../src/domain/levers.ts";
import type { Product, User } from "../src/domain/portfolio.ts";
import { decimalFromString } from "../src/model/decimal.ts";
import { saveBriefAnswer, saveTargetMetrics } from "../src/service/brief-service.ts";
import { addToForecast } from "../src/service/forecast-service.ts";
import { rejectSuggestion } from "../src/service/inbox-service.ts";
import { advanceFeature } from "../src/service/journey-service.ts";
import { setLaunchPlanValue } from "../src/service/launch-plan-service.ts";
import { freezePitch } from "../src/service/pitch-service.ts";
import { addHypotheticalProduct, getFeature, getPortfolio } from "../src/service/portfolio-service.ts";
import type { ProductSummary } from "../src/service/portfolio-service.ts";
import { setCostLine, setFactorValues, setRollout } from "../src/service/sizing-service.ts";
import { findSignedInUser } from "../src/service/user-service.ts";
import { listSuggestions } from "../src/storage/suggestions.ts";

// The demo's new product (PRD 08): Tarumã Investments, an investments
// account inside the app. Ana took its launch case through the whole
// journey before the demo (brief, launch plan, value drivers, value
// sizing, pitch frozen, in the company forecast), so the Products tab and
// Company projections show a second case beside Pix. Every figure is
// fictional (core principle 6).

export const NEW_PRODUCT_ID: string = "taruma-investments";
export const NEW_PRODUCT_LAUNCH_ID: string = "taruma-investments-launch";
const DONE_ON: string = "2026-11-25";

const BRIEF: [("customer" | "need" | "value" | "ask"), string][] = [
  ["customer", "Account holders who keep more than R$ 2,000 idle in the account at the end of the month"],
  ["need", "Earn more than the account pays on their savings without opening another app or bank"],
  ["value", "One tap from the account balance to fixed income, with the same chatbot and the same login"],
  ["ask", "A squad of six for twelve months, then the product's own team after launch"],
];

interface PlannedValue {
  lever: LeverId;
  value: string;
  source: string;
  confidence: Confidence;
}

export const NEW_PRODUCT_PLAN: PlannedValue[] = [
  { lever: "newUsersPerMonth", value: "15000", source: "Analogue: a peer's investments launch reached 1.5% of its account holders a month (fictional)", confidence: "low" },
  { lever: "monthlyRetention", value: "0.98", source: "Benchmark: investment accounts churn less than payment accounts (fictional)", confidence: "medium" },
  { lever: "retentionTrendPerMonth", value: "0", source: "Own estimate: no erosion in the first three years", confidence: "low" },
  { lever: "averageBalancePerUser", value: "3000", source: "Tarumã's top-decile balances, October 2026 (fictional)", confidence: "medium" },
  { lever: "monthlyYieldKeptOnBalances", value: "0.006", source: "Treasury: the spread kept on fixed income (fictional)", confidence: "medium" },
  { lever: "cardSpendPerUser", value: "0", source: "No card in the product", confidence: "high" },
  { lever: "interchangeRate", value: "0", source: "No card in the product", confidence: "high" },
  { lever: "costToServePerUser", value: "3", source: "Custody and support per account (fictional)", confidence: "medium" },
  { lever: "customerAcquisitionCost", value: "40", source: "Cross-sell inside the app only, no paid media (fictional)", confidence: "low" },
  { lever: "fixedCostsPerMonth", value: "600000", source: "Compliance and the product team after launch (fictional)", confidence: "medium" },
];

export function loadNewProduct(database: DatabaseSync, pmId: string): void {
  const ana: User = findSignedInUser(database, pmId);
  const product: Product = addHypotheticalProduct(database, { name: "Tarumã Investments", description: "An investments account inside the app: fixed income from the account balance" }, ana, DONE_ON);
  const launch: string = launchOf(database, product.id);
  for (const [question, text] of BRIEF) {
    saveBriefAnswer(database, launch, question, text, ana, DONE_ON);
  }
  saveTargetMetrics(database, launch, ["newUsers", "revenuePerUser"], ana, DONE_ON);
  advanceFeature(database, launch, ana, DONE_ON);
  // The brief's goal proposes drivers; the launch plan already holds the
  // whole product, so Ana turned them down.
  for (const suggestion of listSuggestions(database, getFeature(database, launch).feature.initiativeId, "pending")) {
    rejectSuggestion(database, suggestion.id, ana.name, DONE_ON);
  }
  for (const planned of NEW_PRODUCT_PLAN) {
    setLaunchPlanValue(database, product.id, planned.lever, { value: decimalFromString(planned.value), source: planned.source, confidence: planned.confidence }, ana, DONE_ON);
  }
  advanceFeature(database, launch, ana, DONE_ON);
  setRollout(database, launch, { launchMonth: 4, adoptionMonths: 9, reason: "Three months to build, nine to reach the plan's pace" }, ana, DONE_ON);
  setCostLine(
    database,
    launch,
    { id: null, name: "Build squad", kind: "monthly", frame: { factors: [{ id: "amount", name: "Squad", unit: "brl", why: "Six people, payroll with charges" }] }, month: null, endMonth: 12, reason: "" },
    ana,
    DONE_ON,
  );
  setFactorValues(database, launch, { kind: "cost", id: "buildSquad" }, "amount", { values: { pessimistic: decimalFromString("360000"), base: decimalFromString("320000"), optimistic: decimalFromString("300000") }, confidence: "high", reason: "Payroll for six, with charges (fictional)", cites: [] }, ana, DONE_ON);
  advanceFeature(database, launch, ana, DONE_ON);
  freezePitch(database, launch, ana, DONE_ON);
  addToForecast(database, launch, ana, DONE_ON);
}

function launchOf(database: DatabaseSync, productId: string): string {
  const summary: ProductSummary | undefined = getPortfolio(database).products.find((item: ProductSummary): boolean => item.product.id === productId);
  const launch: string | undefined = summary?.features[0]?.feature.id;
  if (launch === undefined) {
    throw new Error("The new product has no launch case");
  }
  return launch;
}
