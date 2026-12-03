import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { BriefQuestion } from "../domain/brief.ts";
import { isMove } from "../domain/journey.ts";
import type { Decision, DecisionEntry } from "../domain/journey.ts";
import type { ImplementationStep, User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { saveBriefAnswer, saveTargetMetrics } from "./brief-service.ts";
import { getDecisions } from "./decision-service.ts";
import { acceptSuggestion, proposeSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { advanceFeature } from "./journey-service.ts";
import { reopenStep } from "./status-service.ts";
import { listSuggestions } from "../storage/suggestions.ts";

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-11-20";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const ANSWERED: BriefQuestion[] = ["customer", "need", "value", "ask", "justification"];

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "decisions-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

// The kinds in one step: its moves, or its own choices.
function kindsIn(step: ImplementationStep, moves: boolean): Decision["kind"][] {
  const kinds: Decision["kind"][] = [];
  for (const entry of getDecisions(database, PIX)) {
    if (entry.step === step && isMove(entry.decision) === moves) {
      kinds.push(entry.decision.kind);
    }
  }
  return kinds;
}

function pendingLinkIds(): number[] {
  const ids: number[] = [];
  for (const suggestion of listSuggestions(database, CASE, "pending")) {
    if (suggestion.payload.kind === "lever-link") {
      ids.push(suggestion.id);
    }
  }
  return ids;
}

// Brief finished, lever map with one link kept and one dropped, on to
// ideation, then the brief reopened.
function walkTheJourney(): void {
  saveTargetMetrics(database, PIX, ["churnedUsers", "nps"], ANA, TODAY);
  for (const question of ANSWERED) {
    saveBriefAnswer(database, PIX, question, `About ${question}`, ANA, TODAY);
  }
  advanceFeature(database, PIX, ANA, TODAY);
  // Finishing the brief proposed the goal's driver: monthly retention, up.
  const kept: number = pendingLinkIds()[0] ?? -1;
  const dropped: number = proposeSuggestion(database, CASE, { kind: "lever-link", lever: "cardSpendPerUser", direction: "up", why: "Not really" }, "Claude (MCP)", TODAY).id;
  acceptSuggestion(database, kept, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
  rejectSuggestion(database, dropped, "Ana Souza", TODAY);
  advanceFeature(database, PIX, ANA, TODAY);
  reopenStep(database, PIX, "brief", "The CFO wants the ask in reais", ANA, "2026-11-21");
}

describe("the decision record", (): void => {
  it("starts with the proposal, in the brief (decision log, 2026-11-30)", (): void => {
    expect(kindsIn("brief", true)).toEqual(["proposed"]);
  });

  it("holds each step's own choices, the moves forward, and a reopening with its reason", (): void => {
    walkTheJourney();

    // The company's bar is inherited, not decided here (decision log, 2026-11-30).
    expect(kindsIn("brief", false)).toEqual(["targets", "answer", "answer", "answer", "answer", "answer"]);
    expect(kindsIn("brief", true)).toEqual(["proposed", "continued", "reopened"]);
    expect(kindsIn("lever-map", false)).toEqual(["suggestion", "suggestion"]);
    expect(kindsIn("lever-map", true)).toEqual(["continued"]);
    const reopened: DecisionEntry | undefined = getDecisions(database, PIX).find(
      (entry: DecisionEntry): boolean => entry.decision.kind === "reopened",
    );
    expect(reopened).toEqual({
      step: "brief",
      decidedBy: "Ana Souza",
      decidedOn: "2026-11-21",
      decision: { kind: "reopened", from: "ideation", reason: "The CFO wants the ask in reais" },
    });
  });

  it("keeps moves made on the same day in the order they were made", (): void => {
    walkTheJourney();
    advanceFeature(database, PIX, ANA, "2026-11-22");
    advanceFeature(database, PIX, ANA, "2026-11-22");
    reopenStep(database, PIX, "lever-map", "A sourced range for CAC", ANA, "2026-11-22");
    advanceFeature(database, PIX, ANA, "2026-11-22");

    expect(kindsIn("lever-map", true)).toEqual(["continued", "continued", "reopened", "continued"]);
  });

  it("keeps the lever map's decisions after the brief is reopened", (): void => {
    walkTheJourney();
    const statuses: string[] = [];
    for (const entry of getDecisions(database, PIX)) {
      if (entry.decision.kind === "suggestion") {
        statuses.push(entry.decision.status);
      }
    }
    expect(statuses).toEqual(["accepted", "rejected"]);
  });
});
