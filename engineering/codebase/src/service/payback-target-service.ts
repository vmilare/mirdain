import type { DatabaseSync } from "node:sqlite";
import type { CompanyGoal, PaybackTarget } from "../domain/company-goals.ts";
import type { Initiative } from "../domain/initiative.ts";
import { caseMonthForGoal } from "../model/company/goals.ts";
import { readLatestStatements } from "../storage/company-setup.ts";
import type { StatementsUpload } from "../storage/company-setup.ts";
import { readFeatureByInitiative } from "../storage/portfolio.ts";
import { goalsInForce } from "./goal-state.ts";

// The month a feature's case must pay back by (founder, 2026-12-04). The
// company bar went: the company's goals are the only targets, and a
// feature works on their timeframe. So a case aims at the main goal's
// month, counted from the first projected month as on the pro forma. With
// no main goal, a main goal with no month (a limit), or no statements to
// count from, it aims at the case's last month: "pays back within the
// case".

export function paybackTargetFor(database: DatabaseSync, horizonMonths: number): PaybackTarget {
  const main: CompanyGoal | undefined = goalsInForce(database).find((goal: CompanyGoal): boolean => goal.main);
  const lastActual: string | null = lastActualMonth(database);
  if (main === undefined || main.fact.byMonth === null || lastActual === null) {
    return { month: horizonMonths, goal: null };
  }
  const month: number | null = caseMonthForGoal(main.fact, lastActual, horizonMonths);
  if (month === null) {
    return { month: horizonMonths, goal: null };
  }
  return { month: month, goal: { id: main.id, title: main.title, byMonth: main.fact.byMonth } };
}

// The newest month in the statements Finance uploaded; the pro forma
// projects from the month after it.
function lastActualMonth(database: DatabaseSync): string | null {
  const upload: StatementsUpload | null = readLatestStatements(database);
  if (upload === null) {
    return null;
  }
  let latest: string | null = null;
  for (const row of upload.rows) {
    if (latest === null || row.month > latest) {
      latest = row.month;
    }
  }
  return latest;
}

// For runCase: a feature's case aims at the company's timeframe; a case
// with no feature (the ledger's, the tests') keeps the target it was
// created with.
export function paybackTargetForCase(database: DatabaseSync, initiative: Initiative): PaybackTarget {
  if (readFeatureByInitiative(database, initiative.id) === null) {
    return { month: initiative.targetPaybackMonth, goal: null };
  }
  return paybackTargetFor(database, initiative.horizonMonths);
}
