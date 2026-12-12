import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { Assumption, ScenarioValues } from "../domain/assumption.ts";
import type { CardKind } from "../domain/cards.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { appendStatusChange } from "../storage/status.ts";
import { insertSuggestion } from "../storage/suggestions.ts";
import { listCards } from "./card-service.ts";
import type { AnalystCard } from "./card-service.ts";
import { requireAssumption } from "./case-service.ts";
import { ConflictError } from "./errors.ts";
import { acceptSuggestion, adaptSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { checkCurrentStep } from "./journey-service.ts";
import { addDriver } from "./value-driver-service.ts";
import { setDriverTarget } from "./sizing-service.ts";
import type { User } from "../domain/portfolio.ts";

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-11-20";
const ANA_DECIDES: { owner: string; decidedBy: string } = { owner: "Ana Souza", decidedBy: "Ana Souza" };
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "cards-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function waiting(): AnalystCard[] {
  return listCards(database, PIX).filter((card: AnalystCard): boolean => card.suggestion.status === "pending");
}

// The old case's benchmark card (value ideation, 2026-11-20). The demo no
// longer proposes one since goals with evidence (PRD 05, section R); the
// old case still runs, so its cards still work.
function benchmark(): AnalystCard {
  const id: number = insertSuggestion(
    database,
    CASE,
    {
      kind: "assumption-values",
      key: "retentionGainAmongFeatureUsers",
      customer: "Chatbot users who send Pix by chat",
      need: "Pay someone in one sentence",
      values: { pessimistic: decimalFromString("0.003"), base: decimalFromString("0.007"), optimistic: decimalFromString("0.012") },
      confidence: "low",
      rationale: "Halved: the internal gap is observational",
      source: "Tarumã retention by chatbot use (fictional)",
      date: "2026",
    },
    "Claude (MCP)",
    TODAY,
  );
  const found: AnalystCard | undefined = waiting().find((card: AnalystCard): boolean => card.suggestion.id === id);
  if (found === undefined) {
    throw new Error("The benchmark card is listed");
  }
  return found;
}

describe("the analyst's cards (PRD 05, R2)", (): void => {
  it("show the demo's proposals as cards: analogues, challenges, a risk, and value sizing's", (): void => {
    const kinds: CardKind[] = waiting().map((card: AnalystCard): CardKind => card.kind);
    expect(kinds.sort()).toEqual(["analogue", "analogue", "analogue", "challenge", "challenge", "draft", "evidence", "evidence", "risk"]);
  });

  it("show a benchmark's effect on payback before the PM decides (R8)", (): void => {
    const card: AnalystCard = benchmark();
    // The benchmark halves the retention gain, so the case pays back later.
    expect(card.effect?.paybackNow).toBe(16);
    expect(card.effect?.paybackWith ?? 0).toBeGreaterThan(16);
  });

  it("adopt a benchmark as the assumption's values, owned by who adopts it", (): void => {
    acceptSuggestion(database, benchmark().suggestion.id, ANA_DECIDES, TODAY);
    const gain: Assumption = requireAssumption(database, CASE, "retentionGainAmongFeatureUsers");
    expect(gain.current.source).toBe("AI suggestion");
    expect(gain.current.owner).toBe("Ana Souza");
    expect(gain.current.values.base.toString()).toBe("0.007");
    expect(gain.current.reason).toMatch(/source: Tarumã retention/);
  });

  it("adapt a benchmark: the PM's values, said to be adapted (R4)", (): void => {
    const values: ScenarioValues = {
      pessimistic: decimalFromString("0.004"),
      base: decimalFromString("0.008"),
      optimistic: decimalFromString("0.012"),
    };
    adaptSuggestion(database, benchmark().suggestion.id, values, ANA_DECIDES, TODAY);
    const gain: Assumption = requireAssumption(database, CASE, "retentionGainAmongFeatureUsers");
    expect(gain.current.values.base.toString()).toBe("0.008");
    expect(gain.current.reason).toMatch(/^Adapted suggestion/);
  });

  it("keep dismissed cards, after the waiting ones", (): void => {
    const first: AnalystCard | undefined = waiting()[0];
    rejectSuggestion(database, first?.suggestion.id ?? 0, "Ana Souza", TODAY);
    const all: AnalystCard[] = listCards(database, PIX);
    expect(all[all.length - 1]?.suggestion.status).toBe("rejected");
  });

  it("can only dismiss a benchmark on a number the lever map now holds", (): void => {
    const id: number = insertSuggestion(
      database,
      CASE,
      {
        kind: "assumption-values",
        key: "interchangeRate",
        customer: "-",
        need: "-",
        values: { pessimistic: decimalFromString("0.006"), base: decimalFromString("0.0065"), optimistic: decimalFromString("0.007") },
        confidence: "low",
        rationale: "Proposed before the rule",
        source: "",
        date: "",
      },
      "Claude (MCP)",
      TODAY,
    );
    const old: AnalystCard | undefined = waiting().find((card: AnalystCard): boolean => card.suggestion.id === id);
    expect(old?.applies).toBe(false);
    expect(old?.effect).toBeNull();
    expect((): unknown => acceptSuggestion(database, id, ANA_DECIDES, TODAY)).toThrow(ConflictError);
    expect(rejectSuggestion(database, id, "Ana Souza", TODAY).status).toBe("rejected");
  });
});

describe("finishing value sizing (R22)", (): void => {
  it("waits for every card, the rollout, each goal and the costs; the demo's cards cover them all", (): void => {
    addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
    appendStatusChange(database, "feature", PIX, { step: "ideation", changedOn: TODAY, changedBy: "Ana Souza", reason: null });
    expect(checkCurrentStep(database, PIX).blockers).toEqual([
      { kind: "waiting-cards", count: 9 },
      { kind: "sizing-rollout" },
      { kind: "sizing-no-costs" },
      { kind: "sizing-target", lever: "monthlyRetention" },
      { kind: "sizing-goal", lever: "monthlyRetention" },
    ]);
    for (const card of waiting()) {
      acceptSuggestion(database, card.suggestion.id, ANA_DECIDES, TODAY);
    }
    // The draft suggests a target; the PM sets it (founder, 2026-12-02).
    expect(checkCurrentStep(database, PIX).blockers).toEqual([{ kind: "sizing-target", lever: "monthlyRetention" }]);
    setDriverTarget(database, PIX, "monthlyRetention", { value: decimalFromString("0.9857"), byMonth: 9 }, ANA, TODAY);
    expect(checkCurrentStep(database, PIX).blockers).toEqual([]);
  });
});
