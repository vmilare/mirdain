import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { BriefAnswer, BriefQuestion, TargetMetrics } from "../domain/brief.ts";
import type { MetricCardName } from "../domain/portfolio.ts";
import { briefQuestionSchema, isoDateSchema, metricCardNameSchema } from "../io/schemas.ts";

// The saved versions of a brief's answers (PRD 03, R6). Only ever added;
// the newest per question is current (core principle 2).

export interface SavedAnswer {
  question: BriefQuestion;
  answer: BriefAnswer;
}

interface AnswerRow {
  question: BriefQuestion;
  text: string;
  changed_on: string;
  changed_by: string;
}

const answerRowSchema: z.ZodType<AnswerRow> = z.object({
  question: briefQuestionSchema,
  text: z.string(),
  changed_on: isoDateSchema,
  changed_by: z.string(),
});

export function appendBriefAnswer(database: DatabaseSync, featureId: string, saved: SavedAnswer): void {
  database
    .prepare(
      `INSERT INTO brief_answers (feature_id, question, text, changed_on, changed_by)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(featureId, saved.question, saved.answer.text, saved.answer.changedOn, saved.answer.changedBy);
}

// Every saved version for one feature, oldest first.
export function readBriefAnswers(database: DatabaseSync, featureId: string): SavedAnswer[] {
  const rows: unknown[] = database
    // "justification" (why a case that missed the bar was still worth
    // doing) went with the bar on 2026-12-04; its old rows stay, unread.
    .prepare("SELECT question, text, changed_on, changed_by FROM brief_answers WHERE feature_id = ? AND question != 'justification' ORDER BY id")
    .all(featureId);
  const saved: SavedAnswer[] = [];
  for (const row of rows) {
    const parsed: AnswerRow = answerRowSchema.parse(row);
    saved.push({
      question: parsed.question,
      answer: { text: parsed.text, changedOn: parsed.changed_on, changedBy: parsed.changed_by },
    });
  }
  return saved;
}

// ---- What the feature aims to improve (decision log, 2026-11-30) ----

interface TargetsRow {
  metrics: string;
  changed_on: string;
  changed_by: string;
}

const targetsRowSchema: z.ZodType<TargetsRow> = z.object({
  metrics: z.string(),
  changed_on: isoDateSchema,
  changed_by: z.string(),
});

// The column holds JSON text, so it's checked twice: as text, then as the
// list of metric names that text should contain.
const metricListSchema: z.ZodType<MetricCardName[]> = z.array(metricCardNameSchema);

export function appendTargetMetrics(database: DatabaseSync, featureId: string, targets: TargetMetrics): void {
  database
    .prepare("INSERT INTO brief_targets (feature_id, metrics, changed_on, changed_by) VALUES (?, ?, ?, ?)")
    .run(featureId, JSON.stringify(targets.metrics), targets.changedOn, targets.changedBy);
}

// Every saved choice for one feature, oldest first.
export function readTargetMetrics(database: DatabaseSync, featureId: string): TargetMetrics[] {
  const rows: unknown[] = database
    .prepare("SELECT metrics, changed_on, changed_by FROM brief_targets WHERE feature_id = ? ORDER BY id")
    .all(featureId);
  const saved: TargetMetrics[] = [];
  for (const row of rows) {
    const parsed: TargetsRow = targetsRowSchema.parse(row);
    const metrics: MetricCardName[] = metricListSchema.parse(JSON.parse(parsed.metrics));
    saved.push({ metrics: metrics, changedOn: parsed.changed_on, changedBy: parsed.changed_by });
  }
  return saved;
}
