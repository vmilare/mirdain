import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { BriefQuestion } from "../domain/brief.ts";
import type { StepBlocker } from "../domain/journey.ts";
import type { User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { saveBriefAnswer, saveTargetMetrics } from "./brief-service.ts";
import { ConflictError } from "./errors.ts";
import { acceptSuggestion, proposeSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { advanceFeature, checkCurrentStep } from "./journey-service.ts";
import { getFeatureStatus } from "./status-service.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { FROM_THE_GOAL, addDriver } from "./value-driver-service.ts";

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-11-20";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const CORE: BriefQuestion[] = ["customer", "need", "value", "ask"];

let folder: string;
let database: DatabaseSync;

// The demo without the analyst's fallback: Pix sits at the brief, with no
// answers and no lever proposals yet.
beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "journey-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

// The metric to improve and the four core answers.
function answerTheCore(): void {
  saveTargetMetrics(database, PIX, ["churnedUsers"], ANA, TODAY);
  for (const question of CORE) {
    saveBriefAnswer(database, PIX, question, `An answer to ${question}`, ANA, TODAY);
  }
}

// The demo's Pix case pays back after the company's bar, so its brief also
// needs the PM's word on why it's still worth doing.
function finishTheBrief(): void {
  answerTheCore();
  saveBriefAnswer(database, PIX, "justification", "It keeps our most active users", ANA, TODAY);
}

function blockers(): StepBlocker[] {
  return checkCurrentStep(database, PIX).blockers;
}

function proposeLink(lever: "monthlyRetention" | "costToServePerUser"): number {
  return proposeSuggestion(database, CASE, { kind: "lever-link", lever: lever, direction: "up", why: "Paying by chat keeps users" }, "Claude (MCP)", TODAY).id;
}

describe("the brief step", (): void => {
  it("is blocked by no metric to improve and every empty core answer", (): void => {
    expect(checkCurrentStep(database, PIX).step).toBe("brief");
    expect(blockers()).toContainEqual({ kind: "brief-check", topic: "targets" });
    for (const question of CORE) {
      expect(blockers()).toContainEqual({ kind: "brief-check", topic: question });
    }
  });

  it("refuses to move on while blocked, and keeps the feature where it was", (): void => {
    expect((): void => {
      advanceFeature(database, PIX, ANA, TODAY);
    }).toThrow(ConflictError);
    expect(getFeatureStatus(database, PIX).current.step).toBe("brief");
  });

  it("asks for a justification when the case misses the bar", (): void => {
    answerTheCore();
    expect(blockers()).toEqual([{ kind: "brief-check", topic: "justification" }]);
  });

  it("moves to the lever map once the brief is finished", (): void => {
    finishTheBrief();
    expect(blockers()).toEqual([]);
    expect(advanceFeature(database, PIX, ANA, TODAY).current.step).toBe("lever-map");
  });
});

describe("the value drivers step (the lever map; decision log, 2026-11-30)", (): void => {
  beforeEach((): void => {
    finishTheBrief();
    advanceFeature(database, PIX, ANA, TODAY);
  });

  // The brief's goal (churned users) proposes monthly retention, going up.
  function goalProposal(): Suggestion {
    const found: Suggestion | undefined = listSuggestions(database, CASE, "pending").find(
      (suggestion: Suggestion): boolean => suggestion.payload.kind === "lever-link",
    );
    if (found === undefined) {
      throw new Error("The goal proposed nothing");
    }
    return found;
  }

  it("starts with the drivers the brief's goal points to, signed by the app and waiting for the PM", (): void => {
    expect(goalProposal()).toMatchObject({
      proposedBy: FROM_THE_GOAL,
      payload: { kind: "lever-link", lever: "monthlyRetention", direction: "up" },
    });
    expect(blockers()).toEqual([{ kind: "pending-lever-proposals", count: 1 }, { kind: "no-lever-link" }]);
  });

  it("needs a confirmed driver that helps the result: one that only hurts isn't enough", (): void => {
    rejectSuggestion(database, goalProposal().id, "Ana Souza", TODAY);
    const hurts: number = proposeLink("costToServePerUser");
    acceptSuggestion(database, hurts, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
    expect(blockers()).toEqual([{ kind: "no-lever-link" }]);
    expect((): void => {
      advanceFeature(database, PIX, ANA, TODAY);
    }).toThrow(ConflictError);

    addDriver(database, PIX, "monthlyRetention", "up", "Seniors who send Pix alone stay", ANA, TODAY);
    expect(blockers()).toEqual([]);
  });

  it("waits until every proposal is confirmed or rejected", (): void => {
    const dropped: number = proposeLink("costToServePerUser");
    expect(blockers()).toEqual([{ kind: "pending-lever-proposals", count: 2 }, { kind: "no-lever-link" }]);

    acceptSuggestion(database, goalProposal().id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
    expect(blockers()).toEqual([{ kind: "pending-lever-proposals", count: 1 }]);

    rejectSuggestion(database, dropped, "Ana Souza", TODAY);
    expect(blockers()).toEqual([]);
    expect(advanceFeature(database, PIX, ANA, TODAY).current.step).toBe("ideation");
  });
});
