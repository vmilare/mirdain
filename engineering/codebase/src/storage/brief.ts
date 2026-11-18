import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { BriefAnswer, BriefQuestion } from "../domain/brief.ts";
import { briefQuestionSchema, isoDateSchema } from "../io/schemas.ts";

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
    .prepare("SELECT question, text, changed_on, changed_by FROM brief_answers WHERE feature_id = ? ORDER BY id")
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
