import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { ScenarioValues } from "../domain/assumption.ts";
import type { User } from "../domain/portfolio.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { acceptSuggestion, keepSizingDraft, proposeSuggestion } from "./inbox-service.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { getSizing, runSizing, setBandReason, setCostLine, setDriverGoal, setDriverTarget, setFactorValues, setRollout } from "./sizing-service.ts";
import type { DriverSizingView, SizingResults, SizingView } from "./sizing-service.ts";
import { addDriver } from "./value-driver-service.ts";

// Value sizing, goals with evidence (PRD 05, section R), on the demo's
// Pix feature with one confirmed driver: monthly retention, up.

const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const TODAY: string = "2026-12-02";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const DECIDES: { owner: string; decidedBy: string } = { owner: "Ana Souza", decidedBy: "Ana Souza" };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "sizing-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function d(text: string): Decimal {
  return decimalFromString(text);
}

function three(pessimistic: string, base: string, optimistic: string): ScenarioValues {
  return { pessimistic: d(pessimistic), base: d(base), optimistic: d(optimistic) };
}

function retention(view: SizingView): DriverSizingView {
  const driver: DriverSizingView | undefined = view.drivers.find((item: DriverSizingView): boolean => item.lever === "monthlyRetention");
  if (driver === undefined) {
    throw new Error("No retention driver");
  }
  return driver;
}

// The goal, a squad and the rollout: enough for the case to run.
function sizeIt(): void {
  setRollout(database, PIX, { launchMonth: 4, adoptionMonths: 3, reason: "Ships after the pilot" }, ANA, TODAY);
  setDriverGoal(database, PIX, "monthlyRetention", { frame: null, settleMonths: 2, reason: "" }, ANA, TODAY);
  const target: { kind: "driver"; lever: "monthlyRetention" } = { kind: "driver", lever: "monthlyRetention" };
  setFactorValues(database, PIX, target, "reach", { values: three("0.06", "0.105", "0.16"), confidence: "medium", reason: "Chatbot users × Pix adoption", cites: [] }, ANA, TODAY);
  setFactorValues(database, PIX, target, "effect", { values: three("0.004", "0.01", "0.012"), confidence: "low", reason: "Survey", cites: [] }, ANA, TODAY);
  setCostLine(database, PIX, { id: null, name: "Squad (with payroll)", kind: "monthly", frame: { factors: [{ id: "amount", name: "Squad", unit: "brl", why: "" }] }, month: null, endMonth: null, reason: "" }, ANA, TODAY);
  setFactorValues(database, PIX, { kind: "cost", id: "squadWithPayroll" }, "amount", { values: three("252000", "216000", "198000"), confidence: "high", reason: "Payroll", cites: [] }, ANA, TODAY);
  setDriverTarget(database, PIX, "monthlyRetention", { value: d("0.986"), byMonth: 9 }, ANA, TODAY);
}

describe("getSizing", (): void => {
  it("shows each confirmed driver with the default frame, its band and what's missing", (): void => {
    const view: SizingView = getSizing(database, PIX);
    const driver: DriverSizingView = retention(view);
    expect(driver.goal.frameSource).toBe("default");
    expect(driver.factors.map((factor: DriverSizingView["factors"][number]): string => factor.factor.id)).toEqual(["reach", "effect"]);
    expect(driver.band.low.lessThanOrEqualTo(driver.today)).toBe(true);
    expect(driver.prize).not.toBeNull();
    expect(driver.breakEven.kind).toBe("needs-rollout");
    expect(view.missing).toContainEqual({ kind: "rollout" });
    expect(view.missing).toContainEqual({ kind: "settle", lever: "monthlyRetention" });
    expect(view.missing).toContainEqual({ kind: "no-costs" });
  });

  it("needs the costs for a break-even: with nothing to pay back, any gain would", (): void => {
    setRollout(database, PIX, { launchMonth: 4, adoptionMonths: 0, reason: "" }, ANA, TODAY);
    expect(retention(getSizing(database, PIX)).breakEven.kind).toBe("needs-costs");
  });

  it("finds the break-even once the rollout and a cost are set, before any goal", (): void => {
    setRollout(database, PIX, { launchMonth: 4, adoptionMonths: 0, reason: "" }, ANA, TODAY);
    setCostLine(database, PIX, { id: null, name: "Squad", kind: "monthly", frame: { factors: [{ id: "amount", name: "Squad", unit: "brl", why: "" }] }, month: null, endMonth: null, reason: "" }, ANA, TODAY);
    setFactorValues(database, PIX, { kind: "cost", id: "squad" }, "amount", { values: three("250000", "216000", "200000"), confidence: "high", reason: "Payroll", cites: [] }, ANA, TODAY);
    const driver: DriverSizingView = retention(getSizing(database, PIX));
    expect(driver.breakEven.kind).toBe("found");
    expect(driver.breakEvenAssumesImmediate).toBe(true);
  });
});

describe("sizing the case", (): void => {
  it("runs three scenarios once everything is sized, and nothing is missing", (): void => {
    sizeIt();
    expect(getSizing(database, PIX).missing).toEqual([]);
    const results: SizingResults = runSizing(database, PIX);
    expect(results.scenarios.base.rows).toHaveLength(36);
    expect(results.scenarios.pessimistic.netImpactAtHorizon.lessThan(results.scenarios.optimistic.netImpactAtHorizon)).toBe(true);
  });

  it("refuses to run before the rollout", (): void => {
    expect((): SizingResults => runSizing(database, PIX)).toThrow(/can't run yet/);
  });

  it("keeps the change across the product and where the driver lands", (): void => {
    sizeIt();
    const driver: DriverSizingView = retention(getSizing(database, PIX));
    expect(driver.change?.base.toString()).toBe("0.00105");
    expect(driver.landsAt?.base.equals(driver.today.plus(d("0.00105")))).toBe(true);
  });
});

describe("what a value needs", (): void => {
  it("refuses values with neither a reason nor evidence", (): void => {
    expect((): SizingView =>
      setFactorValues(database, PIX, { kind: "driver", lever: "monthlyRetention" }, "reach", { values: three("0.1", "0.1", "0.1"), confidence: "low", reason: " ", cites: [] }, ANA, TODAY),
    ).toThrow(ValidationError);
  });

  it("refuses a share above 100% and a negative factor", (): void => {
    const target: { kind: "driver"; lever: "monthlyRetention" } = { kind: "driver", lever: "monthlyRetention" };
    expect((): SizingView => setFactorValues(database, PIX, target, "reach", { values: three("0.5", "0.9", "1.2"), confidence: "low", reason: "x", cites: [] }, ANA, TODAY)).toThrow(ValidationError);
    expect((): SizingView => setFactorValues(database, PIX, target, "effect", { values: three("-0.01", "0", "0.01"), confidence: "low", reason: "x", cites: [] }, ANA, TODAY)).toThrow(ValidationError);
  });

  it("refuses a factor that isn't in the frame, and a driver that isn't confirmed", (): void => {
    expect((): SizingView =>
      setFactorValues(database, PIX, { kind: "driver", lever: "monthlyRetention" }, "over60", { values: three("0.1", "0.1", "0.1"), confidence: "low", reason: "x", cites: [] }, ANA, TODAY),
    ).toThrow(NotFoundError);
    expect((): SizingView => setDriverGoal(database, PIX, "interchangeRate", { frame: null, settleMonths: 0, reason: "" }, ANA, TODAY)).toThrow(NotFoundError);
  });

  it("refuses a frame that doesn't end in the driver's unit", (): void => {
    const frame: { factors: { id: string; name: string; unit: "share" | "brl"; why: string }[] } = {
      factors: [
        { id: "reach", name: "Reach", unit: "share", why: "" },
        { id: "ticket", name: "Ticket", unit: "brl", why: "" },
      ],
    };
    expect((): SizingView => setDriverGoal(database, PIX, "monthlyRetention", { frame: frame, settleMonths: 0, reason: "" }, ANA, TODAY)).toThrow(ValidationError);
  });

  it("asks why when a scenario goes beyond the band, and is satisfied by a reason", (): void => {
    sizeIt();
    setFactorValues(database, PIX, { kind: "driver", lever: "monthlyRetention" }, "effect", { values: three("0.01", "0.05", "0.1"), confidence: "low", reason: "Ambitious", cites: [] }, ANA, TODAY);
    expect(getSizing(database, PIX).missing).toContainEqual({ kind: "band-reason", lever: "monthlyRetention" });
    setBandReason(database, PIX, "monthlyRetention", "Seniors churn far more than average today", ANA, TODAY);
    expect(getSizing(database, PIX).missing).toEqual([]);
  });
});

describe("the analyst's proposals", (): void => {
  it("an accepted frame replaces the default; an accepted goal cites its evidence", (): void => {
    const evidence: Suggestion = proposeSuggestion(
      database,
      CASE,
      {
        kind: "driver-evidence",
        lever: "monthlyRetention",
        evidenceKind: "study",
        title: "A study",
        finding: "+5% retention",
        strength: "before-after",
        country: "different",
        customers: "similar",
        product: "similar",
        onDriverScale: "≈ +0.4 pt a month among users",
        quote: "",
        sources: ["https://example.org/study"],
        date: "2024",
      },
      "Claude (MCP)",
      TODAY,
    );
    acceptSuggestion(database, evidence.id, DECIDES, TODAY);
    const frame: Suggestion = proposeSuggestion(
      database,
      CASE,
      {
        kind: "sizing-frame",
        lever: "monthlyRetention",
        factors: [
          { id: "chatbot", name: "Chatbot users", unit: "share", why: "" },
          { id: "pix", name: "Send Pix by chat", unit: "share", why: "" },
          { id: "effect", name: "Gain among them", unit: "rate", why: "" },
        ],
        why: "Adoption has two steps",
      },
      "Claude (MCP)",
      TODAY,
    );
    acceptSuggestion(database, frame.id, DECIDES, TODAY);
    const goal: Suggestion = proposeSuggestion(
      database,
      CASE,
      {
        kind: "sizing-goal",
        lever: "monthlyRetention",
        factors: [
          { factorId: "chatbot", why: "", values: three("0.3", "0.35", "0.4") },
          { factorId: "pix", why: "", values: three("0.2", "0.3", "0.4") },
          { factorId: "effect", why: "", values: three("0.002", "0.004", "0.006") },
        ],
        settleMonths: 3,
        cites: [evidence.id],
        confidence: "low",
        rationale: "From the study, halved for a different country",
      },
      "Claude (MCP)",
      TODAY,
    );
    acceptSuggestion(database, goal.id, DECIDES, TODAY);
    const driver: DriverSizingView = retention(getSizing(database, PIX));
    expect(driver.goal.frameSource).toBe("analyst");
    expect(driver.goal.settleMonths).toBe(3);
    expect(driver.factors[2]?.current?.cites).toEqual([evidence.id]);
    expect(driver.factors[2]?.current?.source).toBe("AI suggestion");
  });

  it("refuses a proposed frame with the wrong unit when Claude sends it", (): void => {
    expect((): Suggestion =>
      proposeSuggestion(
        database,
        CASE,
        {
          kind: "sizing-frame",
          lever: "monthlyRetention",
          factors: [
            { id: "a", name: "A", unit: "brl", why: "" },
            { id: "b", name: "B", unit: "brl", why: "" },
          ],
          why: "x",
        },
        "Claude (MCP)",
        TODAY,
      ),
    ).toThrow(ValidationError);
  });
});

describe("the analyst's first draft (founder, 2026-12-02)", (): void => {
  function draftId(): number {
    const draft: Suggestion | undefined = listSuggestions(database, CASE, "pending").find((item: Suggestion): boolean => item.payload.kind === "sizing-draft");
    if (draft === undefined) {
      throw new Error("The demo has a draft");
    }
    return draft.id;
  }

  it("kept as it is, sizes the whole case: rollout, goal, transition and costs", (): void => {
    keepSizingDraft(database, draftId(), [], DECIDES, TODAY);
    const view: SizingView = getSizing(database, PIX);
    expect(view.rollout?.launchMonth).toBe(4);
    expect(retention(view).goal.frameSource).toBe("analyst");
    expect(retention(view).goal.settleMonths).toBe(3);
    expect(view.costs.map((cost: SizingView["costs"][number]): string => cost.line.name)).toEqual([
      "Squad",
      "AI conversations",
      "Fraud and error losses",
      "Security and compliance",
    ]);
    // Each value keeps the analyst's own justification, behind its "?".
    const gain: DriverSizingView["factors"][number] | undefined = retention(view).factors.find((item: DriverSizingView["factors"][number]): boolean => item.factor.id === "gain");
    expect(gain?.current?.reason).toBe("From the analyst's draft: Half the observed 1.4-point gap, since it's observational.");
    // The target stays the PM's to set: the draft only suggests it.
    expect(retention(view).goal.target).toBeNull();
    expect(retention(view).suggestedTarget?.value.toString()).toBe("0.9857");
    expect(view.missing).toEqual([{ kind: "target", lever: "monthlyRetention" }]);
  });

  it("leaves out the costs the PM unticked", (): void => {
    keepSizingDraft(database, draftId(), [], DECIDES, TODAY, [1, 2]);
    const names: string[] = getSizing(database, PIX).costs.map((cost: SizingView["costs"][number]): string => cost.line.name);
    expect(names).toEqual(["Squad", "Security and compliance"]);
  });

  it("keeps the PM's changes over the draft, and says they were adapted", (): void => {
    keepSizingDraft(
      database,
      draftId(),
      [{ target: { kind: "driver", lever: "monthlyRetention" }, factorId: "gain", values: three("0.002", "0.005", "0.01") }],
      DECIDES,
      TODAY,
    );
    const gain: DriverSizingView["factors"][number] | undefined = retention(getSizing(database, PIX)).factors.find(
      (view: DriverSizingView["factors"][number]): boolean => view.factor.id === "gain",
    );
    expect(gain?.current?.values.base.toString()).toBe("0.005");
    expect(gain?.current?.reason).toMatch(/^Adapted from the analyst's draft/);
    expect(gain?.current?.source).toBe("AI suggestion");
  });

  it("fills only the gaps: the PM's own rollout and frame win", (): void => {
    setRollout(database, PIX, { launchMonth: 7, adoptionMonths: 2, reason: "Our own plan" }, ANA, TODAY);
    setFactorValues(database, PIX, { kind: "driver", lever: "monthlyRetention" }, "reach", { values: three("0.05", "0.08", "0.12"), confidence: "low", reason: "Mine", cites: [] }, ANA, TODAY);
    keepSizingDraft(database, draftId(), [], DECIDES, TODAY);
    const view: SizingView = getSizing(database, PIX);
    expect(view.rollout?.launchMonth).toBe(7);
    // The PM had started on the standard frame, so the draft's frame isn't
    // taken, and neither are its values for factors that frame doesn't have.
    expect(retention(view).goal.frameSource).toBe("default");
    expect(retention(view).factors[0]?.current?.owner).toBe("Ana Souza");
    expect(retention(view).factors[0]?.current?.reason).toBe("Mine");
  });
});

describe("the target (founder, 2026-12-02)", (): void => {
  it("is set by the PM, kept with who and when, and finishes the goal", (): void => {
    sizeIt();
    const view: SizingView = setDriverTarget(database, PIX, "monthlyRetention", { value: d("0.9858"), byMonth: 12 }, ANA, TODAY);
    expect(retention(view).goal.target?.value.toString()).toBe("0.9858");
    expect(retention(view).goal.target?.byMonth).toBe(12);
    expect(retention(view).goal.target?.setBy).toBe("Ana Souza");
    expect(view.missing).toEqual([]);
  });

  it("must move the driver the confirmed way, within a rate's bounds and the case's months", (): void => {
    const today: Decimal = retention(getSizing(database, PIX)).today;
    expect((): SizingView => setDriverTarget(database, PIX, "monthlyRetention", { value: today.minus(d("0.001")), byMonth: 9 }, ANA, TODAY)).toThrow(ValidationError);
    expect((): SizingView => setDriverTarget(database, PIX, "monthlyRetention", { value: d("1.2"), byMonth: 9 }, ANA, TODAY)).toThrow(ValidationError);
    expect((): SizingView => setDriverTarget(database, PIX, "monthlyRetention", { value: d("0.99"), byMonth: 40 }, ANA, TODAY)).toThrow(ValidationError);
  });

  it("survives later changes to the goal", (): void => {
    sizeIt();
    setDriverGoal(database, PIX, "monthlyRetention", { frame: null, settleMonths: 5, reason: "" }, ANA, TODAY);
    expect(retention(getSizing(database, PIX)).goal.target?.value.toString()).toBe("0.986");
  });
});

