import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { MissingItem, MissingList } from "../domain/missing.ts";
import type { User } from "../domain/portfolio.ts";
import type { GapProposal, Suggestion } from "../domain/suggestion.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { openDatabase } from "../storage/database.ts";
import { attachToProductWithFigures, databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { addAttachment } from "./attachment-service.ts";
import { setCompanyBar } from "./bar-service.ts";
import { saveBriefAnswer, saveTargetMetrics } from "./brief-service.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { acceptSuggestion, proposeSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { addRisk, answerNotDesigned, applyGapToCase, closeGapWithNote, getMissing } from "./missing-service.ts";
import type { AppliedFinding } from "./missing-service.ts";
import { requireAssumption, runCase } from "./case-service.ts";
import type { Assumption } from "../domain/assumption.ts";
import { decimalFromString } from "../model/decimal.ts";
import { addFeature, addProduct } from "./portfolio-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const RAFAEL: User = { ...ANA, id: "rafael-costa", name: "Rafael Costa", role: "head-of-product" };
const TODAY: string = "2026-11-18";
const PNG: Uint8Array = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

const RETENTION: GapProposal = {
  kind: "gap",
  title: "Retention evidence",
  why: "Internal data is observational; it decides the payback.",
  assumption: "retentionGainAmongFeatureUsers",
  screenRequest: null,
};
const CONFIRMATION: GapProposal = {
  kind: "gap",
  title: "The confirmation screen",
  why: "It decides how many customers drop off before sending.",
  assumption: "chatbotPixAdoption",
  screenRequest: { step: "Confirming the Pix", assumption: "chatbotPixAdoption" },
};

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, RAFAEL, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

// A brief with a metric to improve, every core answer and a company bar,
// so only gaps remain.
function completeBrief(database: DatabaseSync): void {
  saveTargetMetrics(database, "pix", ["churnedUsers"], ANA, TODAY);
  for (const question of ["customer", "need", "value", "ask"] as const) {
    saveBriefAnswer(database, "pix", question, "Answered", ANA, TODAY);
  }
  setCompanyBar(database, 12, RAFAEL, TODAY);
}

// A full case that can run (base payback in month 16), owned by a feature.
function databaseWithRunnableCase(): DatabaseSync {
  const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
  attachToProductWithFigures(database, tarumaBaseInputs());
  completeBrief(database);
  return database;
}
function propose(database: DatabaseSync, gap: GapProposal): number {
  return proposeSuggestion(database, "pix", gap, "Claude (MCP)", TODAY).id;
}

function accept(database: DatabaseSync, id: number, today: string): Suggestion {
  return acceptSuggestion(database, id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, today);
}

function titles(items: MissingItem[]): string[] {
  const names: string[] = [];
  for (const item of items) {
    names.push(item.kind === "check" ? `check:${item.topic}` : `gap:${item.gap.title}${item.closure === null ? "" : " (closed)"}`);
  }
  return names;
}

describe("the app's own checks", (): void => {
  it("list no metric to improve, every empty core answer and a missing bar, in the brief's order", (): void => {
    const database: DatabaseSync = databaseWithPix();
    saveBriefAnswer(database, "pix", "need", "Six taps", ANA, TODAY);
    expect(titles(getMissing(database, "pix").items)).toEqual(["check:targets", "check:customer", "check:value", "check:ask", "check:bar"]);
  });

  it("ask again for a metric when the PM clears every one", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    saveTargetMetrics(database, "pix", [], ANA, TODAY);
    expect(titles(getMissing(database, "pix").items)).toEqual(["check:targets"]);
  });

  it("disappear once answered: the list is derived, never stored", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    expect(getMissing(database, "pix").items).toEqual([]);
  });

  it("don't count the optional change", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    expect(titles(getMissing(database, "pix").items)).not.toContain("check:change");
  });
});

describe("gaps", (): void => {
  it("join the list only once accepted, in the order they were accepted", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    const retention: number = propose(database, RETENTION);
    const confirmation: number = propose(database, CONFIRMATION);
    const dismissed: number = propose(database, { ...RETENTION, title: "Brand awareness" });
    expect(getMissing(database, "pix").items).toEqual([]);

    accept(database, confirmation, "2026-11-19");
    accept(database, retention, "2026-11-18");
    rejectSuggestion(database, dismissed, "Ana Souza", TODAY);
    expect(titles(getMissing(database, "pix").items)).toEqual(["gap:Retention evidence", "gap:The confirmation screen"]);
  });

  it("stay on the list, closed with the PM's note as its analysis", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    const id: number = propose(database, RETENTION);
    accept(database, id, TODAY);
    const list: MissingList = closeGapWithNote(database, "pix", id, " Pilot with a holdout planned for Q1. ", "", ANA, "2026-11-20");

    expect(list.items[0]).toMatchObject({
      kind: "gap",
      closure: { reason: "noted", finding: "Pilot with a holdout planned for Q1.", source: "", applied: null, closedOn: "2026-11-20", closedBy: "Ana Souza" },
    });
    expect((): MissingList => closeGapWithNote(database, "pix", id, "Again", "", ANA, "2026-11-21")).toThrow(ConflictError);
  });

  it("can't be closed before they're accepted, or on another feature", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const id: number = propose(database, RETENTION);
    expect((): MissingList => closeGapWithNote(database, "pix", id, "Note", "", ANA, TODAY)).toThrow(ConflictError);
    addFeature(database, "digital-account", { name: "Cashback", description: "", question: "Why?" }, ANA, TODAY);
    expect((): MissingList => closeGapWithNote(database, "cashback", id, "Note", "", ANA, TODAY)).toThrow(NotFoundError);
  });
});

describe("a request for one more screen (R9)", (): void => {
  it("closes when a screen is attached after it was accepted", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    addAttachment(database, "pix", { kind: "screen", fileName: "draft.png", title: "Draft" }, PNG, ANA, TODAY);
    const id: number = propose(database, CONFIRMATION);
    accept(database, id, TODAY);
    expect(titles(getMissing(database, "pix").items)).toEqual(["gap:The confirmation screen"]);

    addAttachment(database, "pix", { kind: "screen", fileName: "confirm.png", title: "Confirm" }, PNG, ANA, "2026-11-19");
    expect(getMissing(database, "pix").items[0]).toMatchObject({ closure: { reason: "screen-attached", closedOn: "2026-11-19" } });
  });

  it("answered \"not designed yet\", even while still proposed, closes and notes the assumed step", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    const id: number = propose(database, CONFIRMATION);
    const list: MissingList = answerNotDesigned(database, "pix", id, ANA, TODAY);

    expect(list.items[0]).toMatchObject({ kind: "gap", acceptedBy: "Ana Souza", closure: { reason: "not-designed" } });
    expect(list.assumedSteps).toEqual([{ step: "Confirming the Pix", saidBy: "Ana Souza", saidOn: TODAY }]);
  });

  it("is the only gap that can be answered \"not designed yet\"", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const id: number = propose(database, RETENTION);
    expect((): MissingList => answerNotDesigned(database, "pix", id, ANA, TODAY)).toThrow(ConflictError);
  });
});

describe("a case that misses the bar (decision log, 2026-11-18)", (): void => {


  it("asks for the PM's justification until it's written", (): void => {
    const database: DatabaseSync = databaseWithRunnableCase();
    expect(titles(getMissing(database, "pix").items)).toEqual(["check:justification"]);

    saveBriefAnswer(database, "pix", "justification", "Retention gains build slowly; every month after 16 adds margin.", ANA, TODAY);
    expect(getMissing(database, "pix").items).toEqual([]);
  });

  it("asks nothing when the case meets the bar", (): void => {
    const database: DatabaseSync = databaseWithRunnableCase();
    setCompanyBar(database, 24, RAFAEL, "2026-11-19");
    expect(getMissing(database, "pix").items).toEqual([]);
  });
});

describe("closing a gap records the analysis (decision log, 2026-11-18)", (): void => {
  const QUOTE: GapProposal = {
    kind: "gap",
    title: "Quote for the security and compliance one-off cost",
    why: "The R$ 300,000 has no evidence and lands inside the payback window.",
    assumption: "oneOffSecurityCost",
    screenRequest: null,
  };
  const FOUND: AppliedFinding = {
    values: { pessimistic: decimalFromString("320000"), base: decimalFromString("280000"), optimistic: decimalFromString("260000") },
    confidence: "medium",
    owner: "Ana Souza",
    finding: " The vendor quotes R$ 280,000 for security testing and the compliance review. ",
    evidenceType: "expert",
    source: "Vendor quote, 2026-11-20",
  };

  it("applies what was found to the case: a new revision, its evidence, and the change on record", (): void => {
    const database: DatabaseSync = databaseWithRunnableCase();
    const id: number = proposeSuggestion(database, TEST_INITIATIVE_ID, QUOTE, "Claude (MCP)", TODAY).id;
    accept(database, id, TODAY);
    const before: Assumption = requireAssumption(database, TEST_INITIATIVE_ID, "oneOffSecurityCost");

    const list: MissingList = applyGapToCase(database, "pix", id, FOUND, ANA, "2026-11-20");
    const after: Assumption = requireAssumption(database, TEST_INITIATIVE_ID, "oneOffSecurityCost");

    expect(after.current.values.base.toString()).toBe("280000");
    expect(after.current.reason).toContain("Gap analysis: Quote for the security and compliance one-off cost.");
    expect(after.history).toHaveLength(before.history.length + 1);
    expect(after.evidence[after.evidence.length - 1]).toMatchObject({
      type: "expert",
      description: "The vendor quotes R$ 280,000 for security testing and the compliance review.",
      reference: "Vendor quote, 2026-11-20",
      addedBy: "Ana Souza",
    });
    const closed: MissingItem | undefined = list.items.find((item: MissingItem): boolean => item.kind === "gap");
    expect(closed).toMatchObject({ closure: { reason: "applied", source: "Vendor quote, 2026-11-20", applied: { key: "oneOffSecurityCost" } } });
    if (closed?.kind === "gap" && closed.closure?.applied) {
      expect(closed.closure.applied.before.base.toString()).toBe("300000");
      expect(closed.closure.applied.after.base.toString()).toBe("280000");
    }
    // The model reran on its own: a smaller one-off cost pays back no later.
    expect(runCase(database, TEST_INITIATIVE_ID).scenarios.base.paybackMonth).toBeLessThanOrEqual(16);
  });

  it("needs what was found and its source, and changes nothing without them", (): void => {
    const database: DatabaseSync = databaseWithRunnableCase();
    const id: number = proposeSuggestion(database, TEST_INITIATIVE_ID, QUOTE, "Claude (MCP)", TODAY).id;
    accept(database, id, TODAY);
    expect((): MissingList => applyGapToCase(database, "pix", id, { ...FOUND, source: " " }, ANA, TODAY)).toThrow("Say where it came from");
    expect((): MissingList => applyGapToCase(database, "pix", id, { ...FOUND, finding: "" }, ANA, TODAY)).toThrow("Say what you found");
    expect(requireAssumption(database, TEST_INITIATIVE_ID, "oneOffSecurityCost").current.values.base.toString()).toBe("300000");
  });

  it("can't apply a gap that isn't about a number; a note is required to close one", (): void => {
    const database: DatabaseSync = databaseWithRunnableCase();
    const id: number = proposeSuggestion(database, TEST_INITIATIVE_ID, { ...QUOTE, assumption: null }, "Claude (MCP)", TODAY).id;
    accept(database, id, TODAY);
    expect((): MissingList => applyGapToCase(database, "pix", id, FOUND, ANA, TODAY)).toThrow(ConflictError);
    expect((): MissingList => closeGapWithNote(database, "pix", id, "  ", "", ANA, TODAY)).toThrow("Say what you found");
  });
});

describe("a risk the PM adds (decision log, 2026-11-30)", (): void => {
  it("goes straight onto the list, signed by the PM, and closes like any gap", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const list: MissingList = addRisk(database, "pix", "  Trust in a Pix sent by chat  ", "Our survey only reached users under 40.", ANA, TODAY);

    expect(list.items).toContainEqual(
      expect.objectContaining({
        kind: "gap",
        gap: { kind: "gap", title: "Trust in a Pix sent by chat", why: "Our survey only reached users under 40.", assumption: null, screenRequest: null },
        acceptedBy: "Ana Souza",
        acceptedOn: TODAY,
        closure: null,
      }),
    );
    const risk: MissingItem | undefined = list.items.find((item: MissingItem): boolean => item.kind === "gap");
    if (risk === undefined || risk.kind !== "gap") {
      throw new Error("The risk isn't on the list");
    }
    const closed: MissingList = closeGapWithNote(database, "pix", risk.suggestionId, "A focus group with over-60s is booked.", "Research plan", ANA, "2026-11-20");
    expect(closed.items).toContainEqual(expect.objectContaining({ kind: "gap", closure: expect.objectContaining({ reason: "noted" }) }));
  });

  it("needs both the risk and why it concerns the PM, and an existing feature", (): void => {
    const database: DatabaseSync = databaseWithPix();
    expect((): MissingList => addRisk(database, "pix", " ", "Because", ANA, TODAY)).toThrow(ValidationError);
    expect((): MissingList => addRisk(database, "pix", "Fraud", "  ", ANA, TODAY)).toThrow(ValidationError);
    expect((): MissingList => addRisk(database, "pix", "x".repeat(201), "Because", ANA, TODAY)).toThrow(ValidationError);
    expect((): MissingList => addRisk(database, "nope", "Fraud", "Because", ANA, TODAY)).toThrow(NotFoundError);
    expect(getMissing(database, "pix").items.filter((item: MissingItem): boolean => item.kind === "gap")).toEqual([]);
  });
});
