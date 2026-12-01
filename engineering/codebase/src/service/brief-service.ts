import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import { MAX_TARGET_METRICS } from "../domain/brief.ts";
import type { AnswerWithHistory, Brief, BriefAnswer, BriefQuestion, TargetMetrics, TargetsWithHistory } from "../domain/brief.ts";
import type { Feature, MetricCardName, User } from "../domain/portfolio.ts";
import { appendBriefAnswer, appendTargetMetrics, readBriefAnswers, readTargetMetrics } from "../storage/brief.ts";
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
  return { featureId: featureId, answers: answers, targets: targetsOf(database, featureId) };
}

// The metrics the feature aims to improve (decision log, 2026-11-30), most
// important first. An empty list clears the choice, and the brief's check
// then asks for one again. Saving the same list adds nothing.
export function saveTargetMetrics(
  database: DatabaseSync,
  featureId: string,
  metrics: MetricCardName[],
  by: User,
  today: IsoDate,
): Brief {
  if (metrics.length > MAX_TARGET_METRICS) {
    throw new ValidationError(`Pick at most ${MAX_TARGET_METRICS} metrics`);
  }
  if (new Set(metrics).size !== metrics.length) {
    throw new ValidationError("Pick each metric once");
  }
  const current: TargetMetrics | null = getBrief(database, featureId).targets.current;
  const before: MetricCardName[] = current === null ? [] : current.metrics;
  if (!sameList(before, metrics)) {
    appendTargetMetrics(database, featureId, { metrics: metrics, changedOn: today, changedBy: by.name });
  }
  return getBrief(database, featureId);
}

// Order counts: the first metric is the one that matters most.
function sameList(first: MetricCardName[], second: MetricCardName[]): boolean {
  if (first.length !== second.length) {
    return false;
  }
  for (let index: number = 0; index < first.length; index += 1) {
    if (first[index] !== second[index]) {
      return false;
    }
  }
  return true;
}

function targetsOf(database: DatabaseSync, featureId: string): TargetsWithHistory {
  const saved: TargetMetrics[] = readTargetMetrics(database, featureId);
  const current: TargetMetrics | undefined = saved[saved.length - 1];
  if (current === undefined) {
    return { current: null, history: [] };
  }
  return { current: current, history: saved.slice(0, -1) };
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
