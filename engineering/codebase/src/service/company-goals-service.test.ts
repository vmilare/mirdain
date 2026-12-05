import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import { writeDemoStatements } from "../../demo/taruma-statements.ts";
import type { CompanyGoal } from "../domain/company-goals.ts";
import type { User } from "../domain/portfolio.ts";
import type { GoalFact } from "../model/company/goals.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { uploadStatements } from "./company-setup-service.ts";
import { acceptGoal, dismissGoal, getCompanyGoals, getFeatureGoals, getGoalsSetup, proposeCompanyGoal, retireGoal, reviewFeatureGoal, setMainGoal, writeGoalStatement } from "./company-goals-service.ts";
import type { AlignmentRow, CompanyGoalsView, FeatureGoals, GoalsSetup } from "./company-goals-service.ts";
import { ConflictError, ForbiddenError } from "./errors.ts";
import { acceptSuggestion } from "./inbox-service.ts";
import { freezePitch } from "./pitch-service.ts";
import { getSizing, setDriverTarget } from "./sizing-service.ts";
import { addDriver } from "./value-driver-service.ts";

// The company's goals on the demo: the Head of Product writes them, the
// analyst proposes, Finance decides; the model checks them on the pro
// forma and says which products and features work for or against them.

const TODAY: string = "2026-12-04";
const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const CARLA: User = { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const ANA: User = { ...CARLA, id: "ana-souza", name: "Ana Souza", role: "pm" };
const RAFAEL: User = { ...CARLA, id: "rafael-costa", name: "Rafael Costa", role: "head-of-product" };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "company-goals-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  await writeDemoStatements(join(folder, "statements.xlsx"));
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

function fact(metric: GoalFact["metric"], value: string, byMonth: string | null): GoalFact {
  return { metric: metric, comparator: "atLeast", value: decimalFromString(value), byMonth: byMonth };
}

function propose(title: string, goal: GoalFact): CompanyGoal {
  return proposeCompanyGoal(database, { fact: goal, title: title, quote: title, why: "Read from the text" }, "Claude (MCP)", TODAY);
}

// Tarumã's three goals, written and accepted.
function threeGoals(): CompanyGoal[] {
  writeGoalStatement(database, "Break even on EBITDA by the end of 2027, grow 20% a year, and never fall under 18 months of runway.", RAFAEL, TODAY);
  const goals: CompanyGoal[] = [propose("EBITDA break-even by 2027", fact("ebitda", "0", "2027-12")), propose("Grow 20% a year", fact("revenueGrowth", "0.2", "2027-12")), propose("18 months of runway", fact("runwayMonths", "18", null))];
  for (const goal of goals) {
    acceptGoal(database, goal.id, CARLA, TODAY);
  }
  return goals;
}

async function upload(): Promise<void> {
  await uploadStatements(database, readFileSync(join(folder, "statements.xlsx")), "statements.xlsx", CARLA, TODAY);
}

function sizePix(): void {
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
  for (const suggestion of listSuggestions(database, CASE, "pending")) {
    acceptSuggestion(database, suggestion.id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
  }
  setDriverTarget(database, PIX, "monthlyRetention", { value: decimalFromString("0.9857"), byMonth: 9 }, ANA, TODAY);
}

describe("declaring the goals", (): void => {
  it("lets only the Head of Product write them, and only Finance decide", (): void => {
    expect((): GoalsSetup => writeGoalStatement(database, "Grow", ANA, TODAY)).toThrow(ForbiddenError);
    // Before the Head of Product writes anything, there's nothing to
    // translate. The demo ships Rafael's text, so an empty database.
    const empty: DatabaseSync = openDatabase(join(folder, "empty.sqlite"));
    expect((): CompanyGoal => proposeCompanyGoal(empty, { fact: fact("ebitda", "0", "2027-12"), title: "Too early", quote: "Too early", why: "Test" }, "Claude (MCP)", TODAY)).toThrow(ConflictError);
    empty.close();
    writeGoalStatement(database, "Grow 20% a year.", RAFAEL, TODAY);
    const goal: CompanyGoal = propose("Grow 20% a year", fact("revenueGrowth", "0.2", "2027-12"));
    expect(goal.state).toBe("proposed");
    expect((): GoalsSetup => acceptGoal(database, goal.id, RAFAEL, TODAY)).toThrow(ForbiddenError);
    const setup: GoalsSetup = acceptGoal(database, goal.id, CARLA, TODAY);
    expect(setup.goals[0]).toMatchObject({ state: "accepted", decidedBy: "Carla Mendes", main: true });
    expect(setup.statement?.text).toBe("Grow 20% a year.");
  });

  it("keeps at most three in force, one of them the main goal", (): void => {
    const goals: CompanyGoal[] = threeGoals();
    const fourth: CompanyGoal = propose("Profit by 2028", fact("netIncome", "0", "2028-12"));
    expect((): GoalsSetup => acceptGoal(database, fourth.id, CARLA, TODAY)).toThrow(ConflictError);
    dismissGoal(database, fourth.id, CARLA, TODAY);
    const main: CompanyGoal | undefined = getGoalsSetup(database).goals.find((goal: CompanyGoal): boolean => goal.main);
    expect(main?.id).toBe(goals[0]?.id);
    setMainGoal(database, goals[2]?.id ?? 0, CARLA, TODAY);
    // The main goal retired: the oldest left becomes main.
    const after: GoalsSetup = retireGoal(database, goals[2]?.id ?? 0, CARLA, TODAY);
    expect(after.inForce).toBe(2);
    expect(after.goals.find((goal: CompanyGoal): boolean => goal.main)?.id).toBe(goals[0]?.id);
    expect(after.goals.map((goal: CompanyGoal): string => goal.state)).toEqual(["accepted", "accepted", "retired", "dismissed"]);
  });
});

describe("checking the goals", (): void => {
  it("can't check them before the statements", (): void => {
    threeGoals();
    expect(getCompanyGoals(database, []).checked).toBe(false);
  });

  it("checks each goal on the pro forma, and says which products work for or against it", async (): Promise<void> => {
    threeGoals();
    await upload();
    const view: CompanyGoalsView = getCompanyGoals(database, []);
    expect(view.checks.map((row: CompanyGoalsView["checks"][number]): string => row.baseline.status)).toEqual(["met", "met", "holds"]);
    const credit: AlignmentRow | undefined = view.products.find((row: AlignmentRow): boolean => row.id === "partner-credit");
    // Partner credit's own costs outrun its revenue, and it grows under 20%.
    expect(credit?.cells.map((cell: AlignmentRow["cells"][number]): string => cell.effect.alignment)).toEqual(["against", "against", "against"]);
    expect(credit?.needsReview).toBe(false);
  });
});

describe("a feature against a goal", (): void => {
  it("needs the PM's review before the pitch is frozen", async (): Promise<void> => {
    threeGoals();
    await upload();
    expect(getFeatureGoals(database, PIX).state).toBe("no-case");
    sizePix();
    const before: FeatureGoals = getFeatureGoals(database, PIX);
    // Pix spends first: it delays break-even and shortens the runway, and
    // adds growth.
    expect(before.cells.map((cell: FeatureGoals["cells"][number]): string => cell.effect.alignment)).toEqual(["against", "pro", "against"]);
    expect(before.needsReview).toBe(true);
    expect((): unknown => freezePitch(database, PIX, ANA, TODAY)).toThrow(/review it before freezing/);
    expect((): FeatureGoals => reviewFeatureGoal(database, PIX, before.goals[0]?.id ?? 0, "Retention pays back in 2028", CARLA, TODAY)).toThrow(ForbiddenError);
    reviewFeatureGoal(database, PIX, before.goals[0]?.id ?? 0, "Retention pays back in 2028", ANA, TODAY);
    const after: FeatureGoals = reviewFeatureGoal(database, PIX, before.goals[2]?.id ?? 0, "Runway stays above 30 months", ANA, TODAY);
    expect(after.needsReview).toBe(false);
    expect(freezePitch(database, PIX, ANA, TODAY).frozen[0]?.content.goals.cells[0]?.review?.text).toBe("Retention pays back in 2028");
  });
});

describe("the month a feature's case must pay back by (founder, 2026-12-04)", (): void => {
  it("is the main goal's month, counted from the first projected month", async (): Promise<void> => {
    await upload();
    expect(getSizing(database, PIX).paybackTarget).toEqual({ month: 36, goal: null });

    const goals: CompanyGoal[] = threeGoals();
    const main: CompanyGoal = goals[0] as CompanyGoal;
    // The statements end in October 2026: December 2027 is month 14.
    expect(getSizing(database, PIX).paybackTarget).toEqual({ month: 14, goal: { id: main.id, title: "EBITDA break-even by 2027", byMonth: "2027-12" } });
  });

  it("is the case's last month when the main goal is a limit", async (): Promise<void> => {
    await upload();
    const goals: CompanyGoal[] = threeGoals();
    setMainGoal(database, (goals[2] as CompanyGoal).id, CARLA, TODAY);
    expect(getSizing(database, PIX).paybackTarget).toEqual({ month: 36, goal: null });
  });
});

