import { readFileSync } from "node:fs";
import { uploadStatements } from "../src/service/company-setup-service.ts";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { DEMO_STATEMENTS_PATH, writeDemoStatements } from "./taruma-statements.ts";
import { loadNewProduct } from "./taruma-new-product.ts";
import { DEMO_GOALS_TEXT, FALLBACK_COMPANY_GOALS } from "./taruma-goals.ts";
import { proposeCompanyGoal, writeGoalStatement } from "../src/service/company-goals-service.ts";
import type { DraftGoal, Suggestion, SuggestionPayload } from "../src/domain/suggestion.ts";
import { dirname } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { ScenarioValues } from "../src/domain/assumption.ts";
import type { User } from "../src/domain/portfolio.ts";
import { assumptionsTemplate } from "../src/io/excel.ts";
import { decimalFromString } from "../src/model/decimal.ts";
import { addEvidence, changeAssumption, createInitiative, getCaseView } from "../src/service/case-service.ts";
import { proposeSuggestion } from "../src/service/inbox-service.ts";
import { addUser, findSignedInUser } from "../src/service/user-service.ts";
import { openDatabase } from "../src/storage/database.ts";
import { saveCompanyDetails } from "../src/storage/company-details.ts";
import { insertFeature, insertProduct, saveCompany } from "../src/storage/portfolio.ts";
import { appendMetricInput } from "../src/storage/product-metrics.ts";
import { appendStatusChange } from "../src/storage/status.ts";
import { insertUser } from "../src/storage/users.ts";
import { DEMO_VALUATION, FALLBACK_FINDINGS, FALLBACK_GAPS } from "./taruma-brief.ts";
import { setCompanyValuation } from "../src/service/valuation-service.ts";
import { FALLBACK_LEVER_LINKS, FALLBACK_LEVER_RANGES } from "./taruma-levers.ts";
import { isBaselineKey } from "../src/domain/case-sources.ts";
import { DEMO_ASSUMPTIONS, DEMO_EARLIER_SQUAD_COST, DEMO_INITIATIVE, DEMO_SUGGESTIONS } from "./taruma-case.ts";
import type { DemoAssumption } from "./taruma-case.ts";
import {
  DEMO_FINANCE_NAME,
  DEMO_HEAD_OF_PRODUCT,
  DEMO_COMPANY,
  DEMO_COMPANY_DETAILS,
  DEMO_PM_USERS,
  DEMO_PM_NAME,
  DIGITAL_ACCOUNT,
  DIGITAL_ACCOUNT_DRIVERS,
  DIGITAL_ACCOUNT_MONTHS,
  METRICS_ENTERED_ON,
  PARTNER_CREDIT,
  PARTNER_CREDIT_MONTHS,
  PIX_FEATURE_DESCRIPTION,
} from "./taruma-portfolio.ts";
import type { DemoDriverMonth, DemoMonth, DemoProduct } from "./taruma-portfolio.ts";

// Loads Tarumã's fictional case into a fresh demo database: `npm run demo`.
// It only ever writes to its own file, which it deletes first, so it can't
// touch the PM's real cases in data/cases.sqlite.

export const DEMO_DATABASE_PATH: string = "data/demo.sqlite";

// The baseline as the PM's analyst would send it: the assumptions template,
// filled in. The demo can show "import the baseline from Excel" with it.
export const DEMO_BASELINE_PATH: string = "data/taruma-baseline.xlsx";

// Fixed dates so the demo looks the same every time it's loaded.
const SET_UP_ON: string = "2026-10-20";
const REVISED_ON: string = "2026-10-27";
const PROPOSED_ON: string = "2026-10-29";

function toValues(values: [string, string, string]): ScenarioValues {
  return {
    pessimistic: decimalFromString(values[0]),
    base: decimalFromString(values[1]),
    optimistic: decimalFromString(values[2]),
  };
}

function loadAssumption(database: DatabaseSync, item: DemoAssumption): void {
  // The squad cost gets an earlier value first, so its card shows history.
  if (item.key === "squadMonthlyCost") {
    changeAssumption(
      database,
      DEMO_INITIATIVE.id,
      item.key,
      {
        customer: item.customer,
        need: item.need,
        values: toValues(DEMO_EARLIER_SQUAD_COST),
        confidence: "medium",
        owner: item.owner,
        reason: "First estimate, before the security review",
        source: "manual",
      },
      DEMO_PM_NAME,
      SET_UP_ON,
    );
  }
  const changedOn: string = item.key === "squadMonthlyCost" ? REVISED_ON : SET_UP_ON;
  changeAssumption(
    database,
    DEMO_INITIATIVE.id,
    item.key,
    {
      customer: item.customer,
      need: item.need,
      values: toValues(item.values),
      confidence: item.confidence,
      owner: item.owner,
      reason: item.reason,
      source: "manual",
    },
    DEMO_PM_NAME,
    changedOn,
  );
  for (const evidence of item.evidence) {
    addEvidence(database, DEMO_INITIATIVE.id, item.key, {
      type: evidence.type,
      description: evidence.description,
      reference: evidence.reference,
      addedOn: SET_UP_ON,
      addedBy: DEMO_PM_NAME,
    });
  }
}

// The company, its people and its products (PRD 01). Rafael (Head of
// Product) sets them up; Ana proposes the Pix feature, whose case is the one
// loaded below.
function loadPortfolio(database: DatabaseSync): void {
  saveCompany(database, DEMO_COMPANY);
  saveCompanyDetails(database, DEMO_COMPANY_DETAILS);
  insertUser(database, DEMO_HEAD_OF_PRODUCT);
  const rafael: User = findSignedInUser(database, DEMO_HEAD_OF_PRODUCT.id);
  addUser(database, DEMO_FINANCE_NAME, "finance", rafael, SET_UP_ON);
  for (const name of DEMO_PM_USERS) {
    addUser(database, name, "pm", rafael, SET_UP_ON);
  }
  loadProduct(database, DIGITAL_ACCOUNT, DIGITAL_ACCOUNT_MONTHS, rafael.name);
  loadDrivers(database, DIGITAL_ACCOUNT, DIGITAL_ACCOUNT_DRIVERS, rafael.name);
  loadProduct(database, PARTNER_CREDIT, PARTNER_CREDIT_MONTHS, rafael.name);
  insertFeature(database, {
    id: "pix-through-the-chatbot",
    productId: DIGITAL_ACCOUNT.id,
    initiativeId: DEMO_INITIATIVE.id,
    name: "Pix through the chatbot",
    description: PIX_FEATURE_DESCRIPTION,
    createdOn: SET_UP_ON,
    createdBy: DEMO_PM_NAME,
  });
  // Proposed with its brief open (R16; decision log, 2026-11-30).
  appendStatusChange(database, "feature", "pix-through-the-chatbot", { step: "brief", changedOn: SET_UP_ON, changedBy: DEMO_PM_NAME, reason: null });
}

// PRD 03: the company's valuation settings, entered by Rafael. The brief starts
// empty, for Ana to fill live; the fallback adds what Claude would have
// proposed from it.
function loadBrief(database: DatabaseSync, options: DemoOptions): void {
  const rafael: User = findSignedInUser(database, DEMO_HEAD_OF_PRODUCT.id);
  setCompanyValuation(database, DEMO_VALUATION, rafael, SET_UP_ON);
  // Company setup, step 5: Rafael's own words are always there; the
  // analyst's three goals from them only in the fallback (Claude proposes
  // them live otherwise).
  writeGoalStatement(database, DEMO_GOALS_TEXT, rafael, PROPOSED_ON);
  if (!options.fallback) {
    return;
  }
  for (const finding of FALLBACK_FINDINGS) {
    proposeSuggestion(database, DEMO_INITIATIVE.id, finding, "Claude (MCP)", PROPOSED_ON);
  }
  for (const gap of FALLBACK_GAPS) {
    proposeSuggestion(database, DEMO_INITIATIVE.id, gap, "Claude (MCP)", PROPOSED_ON);
  }
  // PRD 04: benchmark ranges and the levers the Pix feature moves.
  for (const range of FALLBACK_LEVER_RANGES) {
    proposeSuggestion(database, DEMO_INITIATIVE.id, range, "Claude (MCP)", PROPOSED_ON);
  }
  for (const link of FALLBACK_LEVER_LINKS) {
    proposeSuggestion(database, DEMO_INITIATIVE.id, link, "Claude (MCP)", PROPOSED_ON);
  }
  // The analyst's three goals, waiting for Carla (founder, 2026-12-04).
  for (const goal of FALLBACK_COMPANY_GOALS) {
    proposeCompanyGoal(database, goal, "Claude (MCP)", PROPOSED_ON);
  }
}

// PRD 04: what drives the digital account's revenue, month by month.
const DRIVER_KEYS: (keyof Omit<DemoDriverMonth, "month">)[] = ["averageBalance", "yieldKept", "cardSpend", "interchangeRate"];

function loadDrivers(database: DatabaseSync, product: DemoProduct, months: DemoDriverMonth[], by: string): void {
  for (const month of months) {
    for (const key of DRIVER_KEYS) {
      appendMetricInput(database, {
        productId: product.id,
        month: month.month,
        key: key,
        value: decimalFromString(month[key]),
        source: `Tarumã operating figures (fictional), ${month.month}`,
        enteredOn: METRICS_ENTERED_ON,
        enteredBy: by,
      });
    }
  }
}

// The order the figures are entered in each month.
const METRIC_KEYS: (keyof Omit<DemoMonth, "month">)[] = ["activeUsers", "newUsers", "churnedUsers", "revenue", "costToServe", "acquisitionSpend", "nps"];

function loadProduct(database: DatabaseSync, product: DemoProduct, months: DemoMonth[], by: string): void {
  insertProduct(database, {
    id: product.id,
    name: product.details.name,
    description: product.details.description,
    kind: "existing",
    createdOn: SET_UP_ON,
    createdBy: by,
  });
  for (const month of months) {
    for (const key of METRIC_KEYS) {
      appendMetricInput(database, {
        productId: product.id,
        month: month.month,
        key: key,
        value: decimalFromString(month[key]),
        source: `Tarumã operating figures (fictional), ${month.month}`,
        enteredOn: METRICS_ENTERED_ON,
        enteredBy: by,
      });
    }
  }
}

// What `npm run demo` can add on top of the case.
export interface DemoOptions {
  // Pre-load the analyst's findings and gaps as proposals, for a demo where
  // Claude can't run live (PRD 03, section 9).
  fallback: boolean;
}

export async function loadDemo(path: string, baselinePath: string, options: DemoOptions): Promise<void> {
  if (existsSync(path)) {
    rmSync(path);
  }
  rmSync(`${path}-wal`, { force: true });
  rmSync(`${path}-shm`, { force: true });
  mkdirSync(dirname(path), { recursive: true });

  const database: DatabaseSync = openDatabase(path);
  createInitiative(database, DEMO_INITIATIVE);
  loadPortfolio(database);
  for (const item of DEMO_ASSUMPTIONS) {
    // The business numbers come from the digital account's levers (PRD 05,
    // 2026-11-20); the case stores only the feature's own assumptions.
    if (!isBaselineKey(item.key)) {
      loadAssumption(database, item);
    }
  }
  // A goal cites the evidence proposed before it, by the ids the inbox
  // gives (PRD 05, R16).
  const evidence: number[] = [];
  for (const payload of DEMO_SUGGESTIONS) {
    const stored: Suggestion = proposeSuggestion(database, DEMO_INITIATIVE.id, citing(payload, evidence), "Claude (MCP)", PROPOSED_ON);
    if (payload.kind === "driver-evidence") {
      evidence.push(stored.id);
    }
  }
  loadBrief(database, options);
  // After the valuation settings: its frozen pitch carries the case's value.
  loadNewProduct(database, "ana-souza");
  writeFileSync(baselinePath, await assumptionsTemplate(getCaseView(database, DEMO_INITIATIVE.id), "en"));
  database.close();
}

function citing(payload: SuggestionPayload, evidence: number[]): SuggestionPayload {
  if (payload.kind === "sizing-goal") {
    return { ...payload, cites: evidence.slice() };
  }
  if (payload.kind === "sizing-draft") {
    const goals: DraftGoal[] = [];
    for (const goal of payload.goals) {
      goals.push({ ...goal, cites: evidence.slice() });
    }
    return { ...payload, goals: goals };
  }
  return payload;
}

// The fallback for a failed upload (demo plan, "Demo data v2"): Carla's
// upload done ahead, so the profile is proposed and checked, and only her
// signature is left for the audience to see.
export async function proposeFallbackProfile(databasePath: string, statementsPath: string): Promise<void> {
  const database: DatabaseSync = openDatabase(databasePath);
  try {
    await uploadStatements(database, readFileSync(statementsPath), "taruma-statements.xlsx", findSignedInUser(database, "carla-mendes"), SET_UP_ON);
  } finally {
    database.close();
  }
}

// Runs only when this file is started directly (`node demo/load-demo.ts`),
// not when a test imports it.
//
// process.argv is the command line as a list of words: [path to node, path
// to this file, then whatever came after]. npm passes on what follows `--`,
// so `npm run demo -- --fallback` puts "--fallback" in that list.
if (import.meta.main) {
  const fallback: boolean = process.argv.includes("--fallback");
  await loadDemo(DEMO_DATABASE_PATH, DEMO_BASELINE_PATH, { fallback: fallback });
  await writeDemoStatements(DEMO_STATEMENTS_PATH);
  if (fallback) {
    await proposeFallbackProfile(DEMO_DATABASE_PATH, DEMO_STATEMENTS_PATH);
  }
  console.log(`Demo case loaded into ${DEMO_DATABASE_PATH}; baseline written to ${DEMO_BASELINE_PATH}.`);
  console.log(`Company setup: Finance uploads ${DEMO_STATEMENTS_PATH} (fictional past statements).`);
  if (fallback) {
    console.log("Fallback: the analyst's findings and gaps wait in the inbox, as if Claude had read the brief.");
    console.log("Fallback: Carla already uploaded the statements; the profile waits for her signature.");
  }
  console.log("Screens to attach: engineering/codebase/demo/screens/. Research: engineering/codebase/demo/research/.");
  console.log("Start it with: npm run api:demo and npm run web. Script: engineering/codebase/docs/demo-script.md");
}
