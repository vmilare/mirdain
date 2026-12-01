import type { IsoDate } from "./assumption.ts";
import type { MetricCardName } from "./portfolio.ts";

// ---- The product brief (PRD 03) ----
//
// The brief is words, not numbers (tech spec 261118-product-brief, FR3): it
// says who the feature is for, what it changes and what it asks for. Numbers
// only enter the case as assumptions with an owner (core principle 1). The
// one number near the brief, the bar, has its own rules (bar.ts).

// The questions a brief answers, in the order the screen shows them. The
// type below is read from this array, so it is the only list.
export const BRIEF_QUESTIONS = ["customer", "need", "value", "ask", "change", "justification"] as const;

// "customer" | "need" | "value" | "ask" | "change" | "justification"
export type BriefQuestion = (typeof BRIEF_QUESTIONS)[number];

// The core is what the case needs; the change and the justification are
// optional (PRD 03, R3, R4).
export type BriefPart = "core" | "optional";

// Which part each question belongs to.
//
// `satisfies` checks that this object has exactly one entry per question,
// each "core" or "optional": forget a question, or misspell one, and the
// checker complains. Unlike an annotation (`: Record<...>`), it keeps the
// object's own exact type, so `QUESTION_PARTS.ask` is known to be "core",
// not just some BriefPart.
export const QUESTION_PARTS = {
  customer: "core",
  need: "core",
  value: "core",
  ask: "core",
  change: "optional",
  // Why the feature is worth doing although its case misses the company's
  // bar (decision log, 2026-11-18). Asked for only when it misses
  // (missing-service.ts).
  justification: "optional",
} as const satisfies Record<BriefQuestion, BriefPart>;

// One saved version of an answer. Saving a new one adds a row; the older
// rows are its history (core principle 2).
export interface BriefAnswer {
  text: string;
  changedOn: IsoDate;
  changedBy: string;
}

export interface AnswerWithHistory {
  // null until someone answers.
  current: BriefAnswer | null;
  // Earlier versions, oldest first. Doesn't include `current`.
  history: BriefAnswer[];
}

// ---- What the feature aims to improve (decision log, 2026-11-30) ----
//
// The PM picks, on the product's metric cards, the metrics the feature is
// meant to move, most important first: at least one to finish the brief, at
// most three. It's the feature's goal in the product's own numbers, and it
// tells the analyst which levers to look at.

export const MAX_TARGET_METRICS: number = 3;

// One saved choice. A new choice adds a row; older ones are its history.
export interface TargetMetrics {
  // Most important first; no metric twice.
  metrics: MetricCardName[];
  changedOn: IsoDate;
  changedBy: string;
}

export interface TargetsWithHistory {
  // null until someone picks.
  current: TargetMetrics | null;
  history: TargetMetrics[];
}

export interface Brief {
  featureId: string;
  answers: Record<BriefQuestion, AnswerWithHistory>;
  targets: TargetsWithHistory;
}
