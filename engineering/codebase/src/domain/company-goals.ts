import type { GoalFact } from "../model/company/goals.ts";
import type { IsoDate } from "./assumption.ts";

// The company's goals (PRD 02, R2 and R13; founder, 2026-12-04). The Head
// of Product writes what the company intends for the next few years, in
// plain words. The analyst (the user's own Claude) translates it into
// goals the model can check; each lands as a proposal, and Finance
// accepts it and becomes its owner (core principle 3). At most three are
// in force, one of them the main goal. Nothing is overwritten: a new text
// is a new row, and every decision on a goal is an event (core
// principle 2).

export const MAX_GOALS: number = 3;

export interface GoalStatement {
  id: number;
  text: string;
  writtenOn: IsoDate;
  writtenBy: string;
}

// What the analyst proposes: the fact, a short name, the words of the
// text it comes from, and why it reads them that way.
export interface GoalProposal {
  fact: GoalFact;
  title: string;
  quote: string;
  why: string;
}

export type GoalEventKind = "accepted" | "dismissed" | "retired" | "main";

export const GOAL_EVENT_KINDS: GoalEventKind[] = ["accepted", "dismissed", "retired", "main"];

export interface GoalEvent {
  goalId: number;
  kind: GoalEventKind;
  on: IsoDate;
  by: string;
}

export type GoalState = "proposed" | "accepted" | "dismissed" | "retired";

export interface CompanyGoal extends GoalProposal {
  id: number;
  // The text it was translated from.
  statementId: number;
  proposedBy: string;
  proposedOn: IsoDate;
  state: GoalState;
  // Who accepted, dismissed or retired it, and when.
  decidedBy: string | null;
  decidedOn: IsoDate | null;
  main: boolean;
}

// A PM's review of a feature that works against a goal: why it's still
// worth doing, or what will change. Needed before the pitch is frozen.
export interface FeatureGoalReview {
  featureId: string;
  goalId: number;
  text: string;
  writtenOn: IsoDate;
  writtenBy: string;
}

// The month a feature's case must pay back by, and where it comes from
// (founder, 2026-12-04: the bar went; the company's goals are the only
// targets). The main goal's month, counted from the first projected month;
// without one (no goals, a limit, no statements) the case's last month.
export interface PaybackTarget {
  month: number;
  // The main goal it comes from, or null for the case's last month.
  goal: { id: number; title: string; byMonth: string } | null;
}

