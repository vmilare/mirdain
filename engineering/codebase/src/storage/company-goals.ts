import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { FeatureGoalReview, GoalEvent, GoalEventKind, GoalProposal, GoalStatement } from "../domain/company-goals.ts";
import { GOAL_EVENT_KINDS } from "../domain/company-goals.ts";
import type { IsoDate } from "../domain/assumption.ts";
import { decimalTextSchema, isoDateSchema, isoMonthSchema } from "../io/schemas.ts";
import { GOAL_COMPARATORS, GOAL_METRICS } from "../model/company/goals.ts";
import type { GoalComparator, GoalMetric } from "../model/company/goals.ts";
import type { Decimal } from "../model/decimal.ts";

// The company's goals (PRD 02, R2 and R13): the texts the Head of Product
// wrote, the goals the analyst proposed from them, every decision on them,
// and the PMs' reviews of features that work against one. Only ever
// added; what's current is read from the newest rows.

// ---- The texts ----

interface StatementRow {
  id: number;
  text: string;
  written_on: string;
  written_by: string;
}

const statementRowSchema: z.ZodType<StatementRow> = z.object({ id: z.number().int(), text: z.string(), written_on: isoDateSchema, written_by: z.string() });

export function insertGoalStatement(database: DatabaseSync, text: string, on: IsoDate, by: string): void {
  database.prepare("INSERT INTO company_goal_statements (text, written_on, written_by) VALUES (?, ?, ?)").run(text, on, by);
}

export function readLatestGoalStatement(database: DatabaseSync): GoalStatement | null {
  const row: unknown = database.prepare("SELECT id, text, written_on, written_by FROM company_goal_statements ORDER BY id DESC LIMIT 1").get();
  if (row === undefined) {
    return null;
  }
  const parsed: StatementRow = statementRowSchema.parse(row);
  return { id: parsed.id, text: parsed.text, writtenOn: parsed.written_on, writtenBy: parsed.written_by };
}

// ---- The goals the analyst proposed ----

export interface StoredGoal extends GoalProposal {
  id: number;
  statementId: number;
  proposedBy: string;
  proposedOn: IsoDate;
}

interface GoalRow {
  id: number;
  statement_id: number;
  metric: GoalMetric;
  comparator: GoalComparator;
  value: Decimal;
  by_month: string | null;
  title: string;
  quote: string;
  why: string;
  proposed_by: string;
  proposed_on: string;
}

const goalRowSchema: z.ZodType<GoalRow, unknown> = z.object({
  id: z.number().int(),
  statement_id: z.number().int(),
  metric: z.enum(GOAL_METRICS),
  comparator: z.enum(GOAL_COMPARATORS),
  value: decimalTextSchema,
  by_month: isoMonthSchema.nullable(),
  title: z.string(),
  quote: z.string(),
  why: z.string(),
  proposed_by: z.string(),
  proposed_on: isoDateSchema,
});

export function insertGoal(database: DatabaseSync, statementId: number, proposal: GoalProposal, by: string, on: IsoDate): number {
  const result: { lastInsertRowid: number | bigint } = database
    .prepare("INSERT INTO company_goals (statement_id, metric, comparator, value, by_month, title, quote, why, proposed_by, proposed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(statementId, proposal.fact.metric, proposal.fact.comparator, proposal.fact.value.toString(), proposal.fact.byMonth, proposal.title, proposal.quote, proposal.why, by, on);
  return Number(result.lastInsertRowid);
}

// Oldest first.
export function readGoals(database: DatabaseSync): StoredGoal[] {
  const rows: unknown[] = database.prepare("SELECT * FROM company_goals ORDER BY id").all();
  const goals: StoredGoal[] = [];
  for (const row of rows) {
    const parsed: GoalRow = goalRowSchema.parse(row);
    goals.push({
      id: parsed.id,
      statementId: parsed.statement_id,
      fact: { metric: parsed.metric, comparator: parsed.comparator, value: parsed.value, byMonth: parsed.by_month },
      title: parsed.title,
      quote: parsed.quote,
      why: parsed.why,
      proposedBy: parsed.proposed_by,
      proposedOn: parsed.proposed_on,
    });
  }
  return goals;
}

// ---- Decisions on them ----

interface EventRow {
  goal_id: number;
  kind: GoalEventKind;
  on_date: string;
  by_name: string;
}

const eventRowSchema: z.ZodType<EventRow> = z.object({ goal_id: z.number().int(), kind: z.enum(GOAL_EVENT_KINDS), on_date: isoDateSchema, by_name: z.string() });

export function insertGoalEvent(database: DatabaseSync, event: GoalEvent): void {
  database.prepare("INSERT INTO company_goal_events (goal_id, kind, on_date, by_name) VALUES (?, ?, ?, ?)").run(event.goalId, event.kind, event.on, event.by);
}

// Oldest first.
export function readGoalEvents(database: DatabaseSync): GoalEvent[] {
  const rows: unknown[] = database.prepare("SELECT goal_id, kind, on_date, by_name FROM company_goal_events ORDER BY id").all();
  return rows.map((row: unknown): GoalEvent => {
    const parsed: EventRow = eventRowSchema.parse(row);
    return { goalId: parsed.goal_id, kind: parsed.kind, on: parsed.on_date, by: parsed.by_name };
  });
}

// ---- Reviews of features against a goal ----

interface ReviewRow {
  feature_id: string;
  goal_id: number;
  text: string;
  written_on: string;
  written_by: string;
}

const reviewRowSchema: z.ZodType<ReviewRow> = z.object({ feature_id: z.string(), goal_id: z.number().int(), text: z.string(), written_on: isoDateSchema, written_by: z.string() });

export function insertGoalReview(database: DatabaseSync, review: FeatureGoalReview): void {
  database
    .prepare("INSERT INTO feature_goal_reviews (feature_id, goal_id, text, written_on, written_by) VALUES (?, ?, ?, ?, ?)")
    .run(review.featureId, review.goalId, review.text, review.writtenOn, review.writtenBy);
}

// The newest review of each goal, for one feature.
export function readGoalReviews(database: DatabaseSync, featureId: string): FeatureGoalReview[] {
  const rows: unknown[] = database.prepare("SELECT feature_id, goal_id, text, written_on, written_by FROM feature_goal_reviews WHERE feature_id = ? ORDER BY id").all(featureId);
  const newest: Map<number, FeatureGoalReview> = new Map<number, FeatureGoalReview>();
  for (const row of rows) {
    const parsed: ReviewRow = reviewRowSchema.parse(row);
    newest.set(parsed.goal_id, { featureId: parsed.feature_id, goalId: parsed.goal_id, text: parsed.text, writtenOn: parsed.written_on, writtenBy: parsed.written_by });
  }
  return Array.from(newest.values());
}
