import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { AnswerWithHistory, Brief, BriefAnswer, BriefQuestion } from "../domain/brief.ts";
import type { Feature, User } from "../domain/portfolio.ts";
import { appendBriefAnswer, readBriefAnswers } from "../storage/brief.ts";
import type { SavedAnswer } from "../storage/brief.ts";
import { readFeature } from "../storage/portfolio.ts";
import { NotFoundError, ValidationError } from "./errors.ts";

// A feature's brief (PRD 03, R3, R4, R6): short answers in the PM's words,
// each with its history. Nothing here reaches the model (FR3).

// Long enough for a rough paragraph; short enough that the brief stays a
// brief and not a document.
export const MAX_ANSWER_LENGTH: number = 2000;

export function getBrief(database: DatabaseSync, featureId: string): Brief {
  requireFeature(database, featureId);
  const answers: Record<BriefQuestion, AnswerWithHistory> = emptyAnswers();
  for (const saved of readBriefAnswers(database, featureId)) {
    const entry: AnswerWithHistory = answers[saved.question];
    // Rows come oldest first, so each new row pushes the previous current
    // answer into the history.
    if (entry.current !== null) {
      entry.history.push(entry.current);
    }
    entry.current = saved.answer;
  }
  return { featureId: featureId, answers: answers };
}

// Saves a new version of one answer. An empty text clears it (the clearing
// is kept in the history too). Saving the same text again adds nothing, so
// the history only shows real changes.
export function saveBriefAnswer(
  database: DatabaseSync,
  featureId: string,
  question: BriefQuestion,
  text: string,
  by: User,
  today: IsoDate,
): Brief {
  const cleanText: string = text.trim();
  if (cleanText.length > MAX_ANSWER_LENGTH) {
    throw new ValidationError(`Keep the answer under ${MAX_ANSWER_LENGTH} characters`);
  }
  const current: BriefAnswer | null = getBrief(database, featureId).answers[question].current;
  const unchanged: boolean = current === null ? cleanText === "" : current.text === cleanText;
  if (!unchanged) {
    const saved: SavedAnswer = { question: question, answer: { text: cleanText, changedOn: today, changedBy: by.name } };
    appendBriefAnswer(database, featureId, saved);
  }
  return getBrief(database, featureId);
}

// Written out, not built in a loop: the return type makes the checker
// require one entry per question, so a question added to BRIEF_QUESTIONS
// can't be forgotten here.
function emptyAnswers(): Record<BriefQuestion, AnswerWithHistory> {
  return {
    customer: noAnswer(),
    need: noAnswer(),
    value: noAnswer(),
    ask: noAnswer(),
    change: noAnswer(),
    justification: noAnswer(),
  };
}

function noAnswer(): AnswerWithHistory {
  return { current: null, history: [] };
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
