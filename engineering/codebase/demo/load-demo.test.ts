import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { parseAssumptionsImport } from "../src/io/excel.ts";
import type { AssumptionFlag } from "../src/ledger/confidence.ts";
import { getCaseView, runCase } from "../src/service/case-service.ts";
import type { AssumptionView, CaseResults, CaseView } from "../src/service/case-service.ts";
import { listInbox } from "../src/service/inbox-service.ts";
import { getPortfolio } from "../src/service/portfolio-service.ts";
import type { Portfolio } from "../src/service/portfolio-service.ts";
import { listUsers } from "../src/service/user-service.ts";
import type { MetricInput, User } from "../src/domain/portfolio.ts";
import { readCurrentMetricInputs } from "../src/storage/product-metrics.ts";
import { openDatabase } from "../src/storage/database.ts";
import { getMissing } from "../src/service/missing-service.ts";
import type { MissingList } from "../src/domain/missing.ts";
import type { Suggestion } from "../src/domain/suggestion.ts";
import { NEW_PRODUCT_ID, NEW_PRODUCT_LAUNCH_ID } from "./taruma-new-product.ts";
import { forecastVersion } from "../src/service/forecast-service.ts";
import { getLaunchPlan } from "../src/service/launch-plan-service.ts";
import { loadDemo, proposeFallbackProfile } from "./load-demo.ts";
import { writeDemoStatements } from "./taruma-statements.ts";
import { getCompanySetup } from "../src/service/company-setup-service.ts";
import type { CompanySetupView } from "../src/service/company-setup-service.ts";
import { DEMO_INITIATIVE } from "./taruma-case.ts";

// The demo must always load and tell its story; a broken demo found on stage
// is the worst kind of bug.
describe("demo case", async (): Promise<void> => {
  const folder: string = mkdtempSync(join(tmpdir(), "case-lab-demo-"));
  const path: string = join(folder, "demo.sqlite");
  const baselinePath: string = join(folder, "baseline.xlsx");
  await loadDemo(path, baselinePath, { fallback: false });
  const baselineRows: number = (await parseAssumptionsImport(readFileSync(baselinePath))).length;
  const database: DatabaseSync = openDatabase(path);
  const view: CaseView = getCaseView(database, DEMO_INITIATIVE.id);
  const results: CaseResults = runCase(database, DEMO_INITIATIVE.id);
  const pendingCount: number = listInbox(database, DEMO_INITIATIVE.id, "pending").length;
  const portfolio: Portfolio = getPortfolio(database);
  const users: User[] = listUsers(database);
  const accountInputs: MetricInput[] = readCurrentMetricInputs(database, "digital-account");
  const creditInputs: MetricInput[] = readCurrentMetricInputs(database, "partner-credit");
  const missing: MissingList = getMissing(database, "pix-through-the-chatbot");
  const newProductForecast: number | null = forecastVersion(database, NEW_PRODUCT_LAUNCH_ID);
  const newProductPlanMissing: number = getLaunchPlan(database, NEW_PRODUCT_ID).missing.length;
  database.close();
  rmSync(folder, { recursive: true });

  it("writes a baseline workbook the import accepts", (): void => {
    expect(baselineRows).toBe(18);
  });

  function flagsOf(key: string): string[] {
    const found: AssumptionView | undefined = view.assumptions.find((item: AssumptionView): boolean => item.assumption.key === key);
    return (found?.flags ?? []).map((flag: AssumptionFlag): string => flag.kind);
  }

  it("is complete and runs in every scenario", (): void => {
    expect(view.missing).toEqual([]);
    expect(results.scenarios.base.paybackMonth).toBe(16);
    expect(results.scenarios.optimistic.paybackMonth).not.toBeNull();
  });

  it("has a break-even below the base case's assumed gain", (): void => {
    expect(results.breakEven.kind).toBe("found");
  });

  it("shows the flags the story needs", (): void => {
    expect(flagsOf("retentionGainAmongFeatureUsers")).toContain("effect-without-controlled-test");
    expect(flagsOf("chatbotPixAdoption")).toEqual([]);
    expect(flagsOf("fraudAndErrorLossRate")).toContain("confidence-above-evidence");
    expect(flagsOf("oneOffSecurityCost")).toContain("no-evidence");
  });

  it("starts with suggestions waiting in the inbox", (): void => {
    // The template hint, three analogues, two challenges, a risk, a piece of
    // evidence for an assumption, and value sizing's two evidence cards and
    // the analyst's first draft.
    expect(pendingCount).toBe(11);
  });

  it("shows an earlier value in the squad cost's history", (): void => {
    const squad: AssumptionView | undefined = view.assumptions.find(
      (item: AssumptionView): boolean => item.assumption.key === "squadMonthlyCost",
    );
    expect(squad?.assumption.history).toHaveLength(1);
  });

  it("has Tarumã's three users: Rafael runs the product team, Ana builds the case, Carla reads", (): void => {
    expect(users.map((user: User): string => `${user.name} (${user.role})`)).toEqual([
      "Rafael Costa (head-of-product)",
      "Carla Mendes (finance)",
      "Ana Souza (pm)",
    ]);
  });

  it("puts the Pix case under Digital account, beside Partner credit", (): void => {
    expect(portfolio.company).toMatchObject({ name: "Tarumã" });
    expect(portfolio.products).toMatchObject([
      {
        product: { id: "digital-account" },
        features: [{ feature: { name: "Pix through the chatbot", initiativeId: DEMO_INITIATIVE.id }, status: { step: "brief" } }],
      },
      { product: { id: "partner-credit" }, features: [] },
      { product: { id: NEW_PRODUCT_ID, kind: "hypothetical" }, features: [{ feature: { id: NEW_PRODUCT_LAUNCH_ID }, status: { step: "pitch" } }] },
    ]);
  });

  it("has a new product whose launch case is frozen and in the company forecast (PRD 08)", (): void => {
    expect(newProductForecast).toBe(1);
    expect(newProductPlanMissing).toBe(0);
  });

  it("has 12 months of the seven figures for each product, and the revenue drivers for the digital account", (): void => {
    // 12 × 7 figures, plus 12 × 4 revenue drivers for the payment account
    // (PRD 04); partner credit is another business, without them.
    expect(accountInputs).toHaveLength(84 + 48);
    expect(creditInputs).toHaveLength(84);
  });

  it("signs the case's changes with the PM's user name", (): void => {
    const squad: AssumptionView | undefined = view.assumptions.find(
      (item: AssumptionView): boolean => item.assumption.key === "squadMonthlyCost",
    );
    expect(squad?.assumption.current.changedBy).toBe("Ana Souza");
  });

  it("aims the Pix case at its last month while the company has no goals (founder, 2026-12-04)", (): void => {
    expect(results.paybackTarget).toEqual({ month: 36, goal: null });
  });

  it("starts the Pix brief empty, for Ana to fill live", (): void => {
    expect(missing.items).toEqual([
      { kind: "check", topic: "targets" },
      { kind: "check", topic: "customer" },
      { kind: "check", topic: "need" },
      { kind: "check", topic: "value" },
      { kind: "check", topic: "ask" },
    ]);
  });
});

describe("demo case with the fallback (PRD 03, section 9)", async (): Promise<void> => {
  const folder: string = mkdtempSync(join(tmpdir(), "case-lab-demo-fallback-"));
  const path: string = join(folder, "demo.sqlite");
  await loadDemo(path, join(folder, "baseline.xlsx"), { fallback: true });
  const database: DatabaseSync = openDatabase(path);
  const pending: Suggestion[] = listInbox(database, DEMO_INITIATIVE.id, "pending");
  database.close();
  rmSync(folder, { recursive: true });

  function titlesOfGaps(): string[] {
    const titles: string[] = [];
    for (const suggestion of pending) {
      if (suggestion.payload.kind === "gap") {
        titles.push(suggestion.payload.title);
      }
    }
    return titles;
  }

  it("waits with the four gaps of the mock, retention evidence first", (): void => {
    expect(titlesOfGaps()).toEqual(["Retention evidence", "The confirmation screen", "Fraud and error loss rate", "AI cost per conversation"]);
  });

  it("waits with the lever map's benchmark ranges and the Pix links (PRD 04)", (): void => {
    const kinds: string[] = pending.map((item: Suggestion): string => item.payload.kind);
    expect(kinds.filter((kind: string): boolean => kind === "lever-range")).toHaveLength(4);
    expect(kinds.filter((kind: string): boolean => kind === "lever-link")).toHaveLength(2);
  });

  it("waits with the survey's findings, citing its pages", (): void => {
    const references: string[] = [];
    for (const suggestion of pending) {
      if (suggestion.payload.kind === "evidence" && suggestion.payload.reference.startsWith("Survey")) {
        references.push(suggestion.payload.reference);
      }
    }
    expect(references).toHaveLength(3);
    expect(references[0]).toContain("p. 14");
  });
});

describe("the fallback's profile (a failed upload)", (): void => {
  it("has Carla's upload done, checked, and waiting for her signature", async (): Promise<void> => {
    const folder: string = mkdtempSync(join(tmpdir(), "demo-profile-"));
    const databasePath: string = join(folder, "demo.sqlite");
    await loadDemo(databasePath, join(folder, "baseline.xlsx"), { fallback: true });
    await writeDemoStatements(join(folder, "statements.xlsx"));
    await proposeFallbackProfile(databasePath, join(folder, "statements.xlsx"));
    const database: DatabaseSync = openDatabase(databasePath);
    const setup: CompanySetupView = getCompanySetup(database);
    const uploadedBy: string | undefined = setup.upload?.uploadedBy;
    const proposed: boolean = setup.proposed !== null;
    const signed: boolean = setup.signed !== null;
    database.close();
    rmSync(folder, { recursive: true });
    expect(uploadedBy).toBe("Carla Mendes");
    expect(proposed).toBe(true);
    expect(signed).toBe(false);
  });
});
