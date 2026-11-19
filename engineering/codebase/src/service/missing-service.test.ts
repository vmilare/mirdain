import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { MissingItem, MissingList } from "../domain/missing.ts";
import type { User } from "../domain/portfolio.ts";
import type { GapProposal, Suggestion } from "../domain/suggestion.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { openDatabase } from "../storage/database.ts";
import { insertFeature } from "../storage/portfolio.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { addAttachment } from "./attachment-service.ts";
import { setCompanyBar } from "./bar-service.ts";
import { saveBriefAnswer } from "./brief-service.ts";
import { ConflictError, NotFoundError } from "./errors.ts";
import { acceptSuggestion, proposeSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { answerNotDesigned, getMissing, markGapDone } from "./missing-service.ts";
import { addFeature, addProduct } from "./portfolio-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const RAFAEL: User = { ...ANA, id: "rafael-costa", name: "Rafael Costa", role: "head-of-product" };
const TODAY: string = "2026-11-18";
const PNG: Uint8Array = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

const RETENTION: GapProposal = {
  kind: "gap",
  title: "Retention evidence",
  why: "Internal data is observational; it decides the payback.",
  how: "Plan a pilot with a control group.",
  screenRequest: null,
};
const CONFIRMATION: GapProposal = {
  kind: "gap",
  title: "The confirmation screen",
  why: "It decides how many customers drop off before sending.",
  how: "Attach one screen.",
  screenRequest: { step: "Confirming the Pix", assumption: "chatbotPixAdoption" },
};

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, RAFAEL, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

// A brief with every core answer and a company bar, so only gaps remain.
function completeBrief(database: DatabaseSync): void {
  for (const question of ["customer", "need", "value", "ask"] as const) {
    saveBriefAnswer(database, "pix", question, "Answered", ANA, TODAY);
  }
  setCompanyBar(database, 12, RAFAEL, TODAY);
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
  it("list every empty core answer and a missing bar, in the brief's order", (): void => {
    const database: DatabaseSync = databaseWithPix();
    saveBriefAnswer(database, "pix", "need", "Six taps", ANA, TODAY);
    expect(titles(getMissing(database, "pix").items)).toEqual(["check:customer", "check:value", "check:ask", "check:bar"]);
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

  it("stay on the list, closed, once marked done", (): void => {
    const database: DatabaseSync = databaseWithPix();
    completeBrief(database);
    const id: number = propose(database, RETENTION);
    accept(database, id, TODAY);
    const list: MissingList = markGapDone(database, "pix", id, ANA, "2026-11-20");

    expect(list.items[0]).toMatchObject({ kind: "gap", closure: { reason: "done", closedOn: "2026-11-20", closedBy: "Ana Souza" } });
    expect((): MissingList => markGapDone(database, "pix", id, ANA, "2026-11-21")).toThrow(ConflictError);
  });

  it("can't be closed before they're accepted, or on another feature", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const id: number = propose(database, RETENTION);
    expect((): MissingList => markGapDone(database, "pix", id, ANA, TODAY)).toThrow(ConflictError);
    addFeature(database, "digital-account", { name: "Cashback", description: "", question: "Why?" }, ANA, TODAY);
    expect((): MissingList => markGapDone(database, "cashback", id, ANA, TODAY)).toThrow(NotFoundError);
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
  // A full case that can run (base payback in month 16), owned by a feature.
  function databaseWithRunnableCase(): DatabaseSync {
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
    completeBrief(database);
    return database;
  }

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
