import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { Decimal } from "../model/decimal.ts";
import type { User } from "../domain/portfolio.ts";
import type { LeverLinkProposal, LeverRangeProposal, Suggestion } from "../domain/suggestion.ts";
import { proposeSuggestion } from "./inbox-service.ts";
import { openDatabase } from "../storage/database.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { saveTargetMetrics } from "./brief-service.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { getLeverMap } from "./lever-map-service.ts";
import type { LeverMap, RankedLever } from "./lever-map-service.ts";
import { FROM_THE_GOAL, addDriver, proposeGoalDrivers, setRange } from "./value-driver-service.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Lever } from "../domain/levers.ts";

// The feature's value drivers (decision log, 2026-11-30).

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-11-30";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "drivers-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function linkProposals(): Suggestion[] {
  return listSuggestions(database, CASE, null).filter((suggestion: Suggestion): boolean => suggestion.payload.kind === "lever-link");
}

function payloadOf(suggestion: Suggestion | undefined): LeverLinkProposal | null {
  return suggestion !== undefined && suggestion.payload.kind === "lever-link" ? suggestion.payload : null;
}

describe("the drivers the brief's goal points to", (): void => {
  it("are proposed once per metric, in the goal's order, naming every goal that points there", (): void => {
    saveTargetMetrics(database, PIX, ["churnedUsers", "nps", "cac"], ANA, TODAY);
    expect(proposeGoalDrivers(database, PIX, TODAY)).toBe(2);

    const proposals: Suggestion[] = linkProposals();
    expect(proposals.map((suggestion: Suggestion): string => suggestion.proposedBy)).toEqual([FROM_THE_GOAL, FROM_THE_GOAL]);
    expect(payloadOf(proposals[0])).toEqual({
      kind: "lever-link",
      lever: "monthlyRetention",
      direction: "up",
      why:
        "From the brief's goal 1, Churned users: fewer churned users is the same as higher monthly retention; goal 2, NPS: a higher NPS reaches the result through customers staying longer",
    });
    expect(payloadOf(proposals[1])).toMatchObject({ lever: "customerAcquisitionCost", direction: "down" });
  });

  it("aren't proposed again when the brief is finished a second time", (): void => {
    saveTargetMetrics(database, PIX, ["churnedUsers"], ANA, TODAY);
    proposeGoalDrivers(database, PIX, TODAY);
    expect(proposeGoalDrivers(database, PIX, TODAY)).toBe(0);
    expect(linkProposals()).toHaveLength(1);
  });

  it("are nothing without a goal", (): void => {
    expect(proposeGoalDrivers(database, PIX, TODAY)).toBe(0);
  });
});

describe("a driver the PM adds", (): void => {
  it("is confirmed at once, signed by the PM, and the model says it hurts when cost to serve goes up", (): void => {
    const added: Suggestion = addDriver(database, PIX, "costToServePerUser", "up", "  Seniors call support more  ", ANA, TODAY);
    expect(added).toMatchObject({ status: "accepted", proposedBy: "Ana Souza", payload: { why: "Seniors call support more" } });

    const map: LeverMap = getLeverMap(database, PIX);
    const cost: RankedLever | undefined = map.ranked.find((item: RankedLever): boolean => item.lever.id === "costToServePerUser");
    expect(cost?.link).toMatchObject({ direction: "up", acceptedBy: "Ana Souza" });
    expect(cost?.effect).toBe("hurts");
    expect(cost?.whenDown).toBe("helps");
  });

  it("needs a reason, and an existing feature", (): void => {
    expect((): Suggestion => addDriver(database, PIX, "monthlyRetention", "up", "  ", ANA, TODAY)).toThrow(ValidationError);
    expect((): Suggestion => addDriver(database, PIX, "monthlyRetention", "up", "x".repeat(501), ANA, TODAY)).toThrow(ValidationError);
    expect((): Suggestion => addDriver(database, "nope", "monthlyRetention", "up", "Because", ANA, TODAY)).toThrow(NotFoundError);
  });
});

describe("a range the PM sets (decision log, 2026-12-02)", (): void => {
  function lever(id: string): RankedLever | undefined {
    return getLeverMap(database, PIX).ranked.find((item: RankedLever): boolean => item.lever.id === id);
  }

  it("becomes the metric's range, marked as the PM's estimate and signed", (): void => {
    setRange(database, PIX, "interchangeRate", decimalFromString("0.0065"), decimalFromString("0.008"), "  Card network's 2027 schedule  ", ANA, TODAY);
    const range: Lever["range"] | undefined = lever("interchangeRate")?.lever.range;
    expect(range).toMatchObject({ origin: "estimate", source: "Card network's 2027 schedule", confidence: "low", acceptedBy: "Ana Souza" });
    expect(range?.low.toString()).toBe("0.0065");
  });

  it("must hold today's value, stay inside its unit, and say where it comes from", (): void => {
    const d: (text: string) => Decimal = decimalFromString;
    expect((): void => setRange(database, PIX, "interchangeRate", d("0.008"), d("0.009"), "x", ANA, TODAY)).toThrow(ValidationError);
    expect((): void => setRange(database, PIX, "interchangeRate", d("0.008"), d("0.006"), "x", ANA, TODAY)).toThrow(ValidationError);
    expect((): void => setRange(database, PIX, "monthlyRetention", d("0.9"), d("1.1"), "x", ANA, TODAY)).toThrow(ValidationError);
    expect((): void => setRange(database, PIX, "newUsersPerMonth", d("-5"), d("200000"), "x", ANA, TODAY)).toThrow(ValidationError);
    expect((): void => setRange(database, PIX, "interchangeRate", d("0.006"), d("0.008"), " ", ANA, TODAY)).toThrow(ValidationError);
    expect((): void => setRange(database, "nope", "interchangeRate", d("0.006"), d("0.008"), "x", ANA, TODAY)).toThrow(NotFoundError);
  });

  it("is checked the same way when the analyst proposes it", (): void => {
    const outside: LeverRangeProposal = {
      kind: "lever-range",
      lever: "interchangeRate",
      low: decimalFromString("0.008"),
      high: decimalFromString("0.009"),
      source: "A study",
      date: "2026",
      why: "Because",
    };
    expect((): Suggestion => proposeSuggestion(database, CASE, outside, "Claude", TODAY)).toThrow(ValidationError);
  });
});

describe("the key metrics and the product's figures (decision log, 2026-12-02)", (): void => {
  it("name the figures each metric comes from, and tag the rest as suggested", (): void => {
    const ranked: RankedLever[] = getLeverMap(database, PIX).ranked;
    const retention: RankedLever | undefined = ranked.find((item: RankedLever): boolean => item.lever.id === "monthlyRetention");
    const fixed: RankedLever | undefined = ranked.find((item: RankedLever): boolean => item.lever.id === "fixedCostsPerMonth");
    expect(retention?.lever).toMatchObject({ figures: ["activeUsers", "churnedUsers"], suggested: false });
    expect(fixed?.lever).toMatchObject({ figures: [], suggested: true });
    const suggested: string[] = ranked.filter((item: RankedLever): boolean => item.lever.suggested).map((item: RankedLever): string => item.lever.id);
    expect(suggested.sort()).toEqual(["fixedCostsPerMonth", "incomeTaxRate", "revenueTaxRate"]);
  });
});
