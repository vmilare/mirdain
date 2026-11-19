import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { BarEstimate, CompanyBar } from "../domain/bar.ts";
import type { User } from "../domain/portfolio.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { openDatabase } from "../storage/database.ts";
import { insertFeature } from "../storage/portfolio.ts";
import { MAX_BAR_MONTHS, barInForce, getFeatureBar, paybackTargetForCase, setBarEstimate, setCompanyBar } from "./bar-service.ts";
import { requireInitiative, runCase } from "./case-service.ts";
import { ConflictError, ForbiddenError, ValidationError } from "./errors.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { DEFAULT_CASE_SETTINGS, addFeature, addProduct, getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const RAFAEL: User = { ...ANA, id: "rafael-costa", name: "Rafael Costa", role: "head-of-product" };
const CARLA: User = { ...ANA, id: "carla-mendes", name: "Carla Mendes", role: "finance" };

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, RAFAEL, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

function caseTargetOfPix(database: DatabaseSync): number {
  const view: FeatureView = getFeature(database, "pix");
  return paybackTargetForCase(database, requireInitiative(database, view.feature.initiativeId));
}

describe("the range of a bar", (): void => {
  it("ends at the case's horizon, so every bar can be tested", (): void => {
    expect(MAX_BAR_MONTHS).toBe(DEFAULT_CASE_SETTINGS.horizonMonths);
  });

  it("refuses zero, fractions and anything past the horizon", (): void => {
    const database: DatabaseSync = databaseWithPix();
    for (const months of [0, 12.5, MAX_BAR_MONTHS + 1]) {
      expect((): unknown => setCompanyBar(database, months, RAFAEL, "2026-11-18")).toThrow(ValidationError);
    }
  });
});

describe("the company bar", (): void => {
  it("is set by the Head of Product, signed and dated, and the newest counts", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 24, RAFAEL, "2026-11-01");
    setCompanyBar(database, 12, RAFAEL, "2026-11-18");
    expect(getFeatureBar(database, "pix").inForce).toEqual({ paybackMonths: 12, source: "company", setBy: "Rafael Costa", setOn: "2026-11-18" });
    expect(caseTargetOfPix(database)).toBe(12);
  });

  it("is what a feature's case run is judged against", (): void => {
    // A full case, so it can run, owned by a feature.
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    addProduct(database, { name: "Digital account", description: "" }, RAFAEL, "2026-10-20");
    insertFeature(database, {
      id: "pix",
      productId: "digital-account",
      initiativeId: TEST_INITIATIVE_ID,
      name: "Pix",
      description: "",
      createdOn: "2026-10-20",
      createdBy: "Ana Souza",
    });
    setCompanyBar(database, 12, RAFAEL, "2026-11-18");
    expect(runCase(database, TEST_INITIATIVE_ID).targetPaybackMonth).toBe(12);
  });

  it("can't be set by a PM or by Finance", (): void => {
    expect((): unknown => setCompanyBar(databaseWithPix(), 12, ANA, "2026-11-18")).toThrow(ForbiddenError);
    expect((): unknown => setCompanyBar(databaseWithPix(), 12, CARLA, "2026-11-18")).toThrow(ForbiddenError);
  });
});

describe("a PM's estimate", (): void => {
  it("counts while the company has no bar", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setBarEstimate(database, "pix", 18, ANA, "2026-11-18");
    expect(getFeatureBar(database, "pix").inForce).toMatchObject({ paybackMonths: 18, source: "estimate", setBy: "Ana Souza" });
    expect(caseTargetOfPix(database)).toBe(18);
  });

  it("gives way to the company's bar, and can't be set once there is one", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setBarEstimate(database, "pix", 18, ANA, "2026-11-18");
    setCompanyBar(database, 12, RAFAEL, "2026-11-19");
    expect(getFeatureBar(database, "pix").inForce.source).toBe("company");
    expect((): unknown => setBarEstimate(database, "pix", 20, ANA, "2026-11-20")).toThrow(ConflictError);
  });

  it("is absent at first: the case keeps the target it was created with", (): void => {
    const database: DatabaseSync = databaseWithPix();
    expect(getFeatureBar(database, "pix").inForce).toEqual({
      paybackMonths: DEFAULT_CASE_SETTINGS.targetPaybackMonth,
      source: "case",
      setBy: null,
      setOn: null,
    });
  });
});

describe("the bar in force", (): void => {
  it("is the company's bar, else the estimate, else the case's own target", (): void => {
    const company: CompanyBar = { paybackMonths: 12, setOn: "2026-11-18", setBy: "Rafael Costa" };
    const estimate: BarEstimate = { paybackMonths: 18, changedOn: "2026-11-17", changedBy: "Ana Souza" };
    expect(barInForce(company, estimate, 24).source).toBe("company");
    expect(barInForce(null, estimate, 24).source).toBe("estimate");
    expect(barInForce(null, null, 24)).toEqual({ paybackMonths: 24, source: "case", setBy: null, setOn: null });
  });
});
