import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { BarException, CompanyBar, FeatureBar } from "../domain/bar.ts";
import type { User } from "../domain/portfolio.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { openDatabase } from "../storage/database.ts";
import { insertFeature } from "../storage/portfolio.ts";
import {
  MAX_BAR_MONTHS,
  answerBarException,
  barInForce,
  getFeatureBar,
  paybackTargetForCase,
  requestBarException,
  setBarEstimate,
  setCompanyBar,
} from "./bar-service.ts";
import { requireInitiative, runCase } from "./case-service.ts";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { DEFAULT_CASE_SETTINGS, addFeature, addProduct, getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const CARLA: User = { ...ANA, id: "carla-mendes", name: "Carla Mendes", role: "finance" };
const BRUNO: User = { ...ANA, id: "bruno-lima", name: "Bruno Lima", role: "finance" };

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, CARLA, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

function caseTargetOfPix(database: DatabaseSync): number {
  const view: FeatureView = getFeature(database, "pix");
  return paybackTargetForCase(database, requireInitiative(database, view.feature.initiativeId));
}

// Ana asks for 18 months; returns the request's id.
function askForEighteen(database: DatabaseSync): number {
  const bar: FeatureBar = requestBarException(database, "pix", 18, "Retention pays off slowly", ANA, "2026-11-19");
  if (bar.waiting === null) {
    throw new Error("Expected a waiting request");
  }
  return bar.waiting.id;
}

describe("the range of a bar", (): void => {
  it("ends at the case's horizon, so every bar can be tested", (): void => {
    expect(MAX_BAR_MONTHS).toBe(DEFAULT_CASE_SETTINGS.horizonMonths);
  });

  it("refuses zero, fractions and anything past the horizon", (): void => {
    const database: DatabaseSync = databaseWithPix();
    for (const months of [0, 12.5, MAX_BAR_MONTHS + 1]) {
      expect((): unknown => setCompanyBar(database, months, CARLA, "2026-11-18")).toThrow(ValidationError);
    }
  });
});

describe("the company bar", (): void => {
  it("is set by Finance, signed and dated, and the newest counts", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 24, CARLA, "2026-11-01");
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    expect(getFeatureBar(database, "pix").inForce).toEqual({ paybackMonths: 12, source: "company", setBy: "Carla Mendes", setOn: "2026-11-18" });
    expect(caseTargetOfPix(database)).toBe(12);
  });

  it("is what a feature's case run is judged against", (): void => {
    // A full case, so it can run, owned by a feature.
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    addProduct(database, { name: "Digital account", description: "" }, CARLA, "2026-10-20");
    insertFeature(database, {
      id: "pix",
      productId: "digital-account",
      initiativeId: TEST_INITIATIVE_ID,
      name: "Pix",
      description: "",
      createdOn: "2026-10-20",
      createdBy: "Ana Souza",
    });
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    expect(runCase(database, TEST_INITIATIVE_ID).targetPaybackMonth).toBe(12);
  });

  it("can't be set by a PM", (): void => {
    expect((): unknown => setCompanyBar(databaseWithPix(), 12, ANA, "2026-11-18")).toThrow(ForbiddenError);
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
    setCompanyBar(database, 12, CARLA, "2026-11-19");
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

describe("an exception", (): void => {
  it("waits for Finance and doesn't change the bar until approved", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    askForEighteen(database);
    const bar: FeatureBar = getFeatureBar(database, "pix");
    expect(bar.waiting).toMatchObject({ paybackMonths: 18, reason: "Retention pays off slowly", requestedBy: "Ana Souza", status: "waiting" });
    expect(bar.inForce.paybackMonths).toBe(12);
    expect(caseTargetOfPix(database)).toBe(12);
  });

  it("counts once Finance approves it, with who and when", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    const id: number = askForEighteen(database);
    const bar: FeatureBar = answerBarException(database, "pix", id, "approve", "Fine for a retention play", CARLA, "2026-11-20");

    expect(bar.inForce).toEqual({ paybackMonths: 18, source: "exception", setBy: "Carla Mendes", setOn: "2026-11-20" });
    expect(bar.company?.paybackMonths).toBe(12);
    expect(bar.waiting).toBeNull();
    expect(bar.exceptions[0]).toMatchObject({ status: "approved", decidedBy: "Carla Mendes", note: "Fine for a retention play" });
    expect(caseTargetOfPix(database)).toBe(18);
  });

  it("leaves the company bar in force when rejected", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    const id: number = askForEighteen(database);
    const bar: FeatureBar = answerBarException(database, "pix", id, "reject", "Not for this quarter", CARLA, "2026-11-20");
    expect(bar.inForce.source).toBe("company");
    expect(bar.exceptions[0]?.status).toBe("rejected");
  });

  it("can only be answered by Finance, never by whoever asked, and only once", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    const byAna: number = askForEighteen(database);
    expect((): unknown => answerBarException(database, "pix", byAna, "approve", "", ANA, "2026-11-20")).toThrow(ForbiddenError);

    answerBarException(database, "pix", byAna, "reject", "", CARLA, "2026-11-20");
    expect((): unknown => answerBarException(database, "pix", byAna, "approve", "", BRUNO, "2026-11-21")).toThrow(ConflictError);

    const byCarla: number = requestBarException(database, "pix", 15, "Testing", CARLA, "2026-11-21").waiting?.id ?? 0;
    expect((): unknown => answerBarException(database, "pix", byCarla, "approve", "", CARLA, "2026-11-21")).toThrow(ForbiddenError);
    expect(answerBarException(database, "pix", byCarla, "approve", "", BRUNO, "2026-11-21").inForce.paybackMonths).toBe(15);
  });

  it("is refused with no company bar, while another waits, or without a reason", (): void => {
    const database: DatabaseSync = databaseWithPix();
    expect((): unknown => requestBarException(database, "pix", 18, "Slow", ANA, "2026-11-19")).toThrow(ConflictError);
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    expect((): unknown => requestBarException(database, "pix", 18, "  ", ANA, "2026-11-19")).toThrow(ValidationError);
    askForEighteen(database);
    expect((): unknown => requestBarException(database, "pix", 20, "More", ANA, "2026-11-19")).toThrow(ConflictError);
  });

  it("must belong to the feature it's answered on", (): void => {
    const database: DatabaseSync = databaseWithPix();
    setCompanyBar(database, 12, CARLA, "2026-11-18");
    const id: number = askForEighteen(database);
    expect((): unknown => answerBarException(database, "other", id, "approve", "", CARLA, "2026-11-20")).toThrow(NotFoundError);
  });
});

describe("the bar in force", (): void => {
  it("follows the newest approved exception", (): void => {
    const exception: BarException = {
      id: 1,
      featureId: "pix",
      paybackMonths: 18,
      reason: "",
      requestedOn: "2026-11-19",
      requestedBy: "Ana Souza",
      status: "approved",
      decidedOn: "2026-11-20",
      decidedBy: "Carla Mendes",
      note: "",
    };
    const later: BarException = { ...exception, id: 2, paybackMonths: 20, decidedOn: "2026-11-25" };
    const waiting: BarException = { ...exception, id: 3, paybackMonths: 30, status: "waiting", decidedOn: null, decidedBy: null };
    const company: CompanyBar = { paybackMonths: 12, setOn: "2026-11-18", setBy: "Carla Mendes" };
    expect(barInForce(company, null, [exception, later, waiting], 24).paybackMonths).toBe(20);
  });
});
