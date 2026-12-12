import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { CompanyGoal, GoalEvent, GoalState } from "../domain/company-goals.ts";
import { readGoalEvents, readGoals } from "../storage/company-goals.ts";
import type { StoredGoal } from "../storage/company-goals.ts";

// Where each of the company's goals stands, read from its events (PRD 02,
// R13). Its own module, with nothing but storage below it, so value sizing
// can read the main goal (payback-target-service.ts) without importing the
// pro forma, which itself runs value sizing.

// The goals in force: accepted and not retired, the main one first.
export function goalsInForce(database: DatabaseSync): CompanyGoal[] {
  const accepted: CompanyGoal[] = currentGoals(database).filter((goal: CompanyGoal): boolean => goal.state === "accepted");
  const main: CompanyGoal[] = accepted.filter((goal: CompanyGoal): boolean => goal.main);
  const others: CompanyGoal[] = accepted.filter((goal: CompanyGoal): boolean => !goal.main);
  return main.concat(others);
}

// Each goal with where its events leave it. The newest "main" event among
// the goals in force names the main goal.
export function currentGoals(database: DatabaseSync): CompanyGoal[] {
  const events: GoalEvent[] = readGoalEvents(database);
  const goals: CompanyGoal[] = readGoals(database).map((stored: StoredGoal): CompanyGoal => withEvents(stored, events));
  let mainId: number | null = null;
  for (const event of events) {
    const goal: CompanyGoal | undefined = goals.find((item: CompanyGoal): boolean => item.id === event.goalId);
    if (event.kind === "main" && goal !== undefined && goal.state === "accepted") {
      mainId = event.goalId;
    }
  }
  for (const goal of goals) {
    goal.main = goal.id === mainId;
  }
  return goals;
}

function withEvents(stored: StoredGoal, events: GoalEvent[]): CompanyGoal {
  let state: GoalState = "proposed";
  let decidedBy: string | null = null;
  let decidedOn: IsoDate | null = null;
  for (const event of events) {
    if (event.goalId !== stored.id || event.kind === "main") {
      continue;
    }
    state = event.kind;
    decidedBy = event.by;
    decidedOn = event.on;
  }
  return { ...stored, state: state, decidedBy: decidedBy, decidedOn: decidedOn, main: false };
}
