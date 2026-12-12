import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { PaybackTarget } from "../domain/company-goals.ts";
import type { BriefQuestion } from "../domain/brief.ts";
import { BRIEF_QUESTIONS } from "../domain/brief.ts";
import type { Initiative } from "../domain/initiative.ts";
import type { LeverId } from "../domain/levers.ts";
import type { GapItem, MissingItem } from "../domain/missing.ts";
import type { MetricCardName, User } from "../domain/portfolio.ts";
import type { DriverEvidenceProposal, Insight, InsightCategory, Suggestion } from "../domain/suggestion.ts";
import type { Wire } from "../io/wire.ts";
import { appendPitchVersion, readPitchVersions } from "../storage/pitch.ts";
import type { StoredPitchVersion } from "../storage/pitch.ts";
import { listInsights, listSuggestions } from "../storage/suggestions.ts";
import { getBrief } from "./brief-service.ts";
import type { Brief } from "../domain/brief.ts";
import { requireInitiative } from "./case-service.ts";
import { getFeatureGoals, requireGoalsReviewed } from "./company-goals-service.ts";
import type { FeatureGoals } from "./company-goals-service.ts";
import { ConflictError } from "./errors.ts";
import { getMissing } from "./missing-service.ts";
import { getFeature } from "./portfolio-service.ts";
import type { FeatureView } from "./portfolio-service.ts";
import { getSizing, runSizing } from "./sizing-service.ts";
import type { CostView, DriverSizingView, SizingResults, SizingView } from "./sizing-service.ts";

// The product pitch (PRD 06): the case as one story for the CFO, the same
// numbers in the page, the Excel sheet and any frozen version (R6). Built
// from what the earlier steps decided; it computes nothing of its own: every
// number is the model's, through value sizing (core principle 1).

export interface PitchEvidence {
  id: number;
  lever: LeverId;
  title: string;
  finding: string;
  strength: DriverEvidenceProposal["strength"];
  quote: string;
  sources: string[];
  date: string;
}

export interface PitchConsidered {
  // The CFO's questions and challenges, the risks and the analogues the PM
  // kept from the first take and follow-ups.
  questions: Insight[];
  risks: Insight[];
  analogues: Insight[];
  // The brief's risks and gaps, with what was found when closed (R10).
  briefRisks: GapItem[];
  // How many of the first take's proposals the PM dismissed.
  dismissed: number;
}

export interface PitchContent {
  featureId: string;
  featureName: string;
  productName: string;
  // The question the case answers.
  question: string;
  // The brief's answers, as they stand.
  brief: Record<BriefQuestion, string | null>;
  aimsToImprove: MetricCardName[];
  sizing: SizingView;
  // null when the case can't run (the step wasn't finished).
  results: SizingResults | null;
  evidence: PitchEvidence[];
  considered: PitchConsidered;
  // What the feature does to each of the company's goals, with the PM's
  // reviews (founder, 2026-12-04). Missing from versions frozen before.
  goals: FeatureGoals;
  builtOn: IsoDate;
}

export interface PitchVersion {
  version: number;
  frozenOn: IsoDate;
  frozenBy: string;
  // Stored as JSON: decimals as text.
  content: Wire<PitchContent>;
}

export interface PitchView {
  live: PitchContent;
  // Oldest first; the newest is the one that goes to approval.
  frozen: PitchVersion[];
}

export function getPitch(database: DatabaseSync, featureId: string, today: IsoDate): PitchView {
  return { live: buildPitch(database, featureId, today), frozen: frozenVersions(database, featureId) };
}

// Freeze the case as it stands for approval (R8): later changes to value
// sizing don't touch it. Needs a case the model can run.
export function freezePitch(database: DatabaseSync, featureId: string, by: User, today: IsoDate): PitchView {
  const content: PitchContent = buildPitch(database, featureId, today);
  if (content.results === null) {
    throw new ConflictError("The case can't run yet: finish value sizing before freezing the pitch");
  }
  requireGoalsReviewed(database, featureId);
  const earlier: StoredPitchVersion[] = readPitchVersions(database, featureId);
  appendPitchVersion(database, featureId, { version: earlier.length + 1, content: JSON.stringify(content), frozenOn: today, frozenBy: by.name });
  return getPitch(database, featureId, today);
}

// What keeps the pitch from being finished: a version frozen for approval.
export function pitchIsFrozen(database: DatabaseSync, featureId: string): boolean {
  return readPitchVersions(database, featureId).length > 0;
}

// The pitch in its JSON form: the live one, or a frozen version by number.
export function pitchContent(database: DatabaseSync, featureId: string, version: number | null, today: IsoDate): Wire<PitchContent> {
  if (version === null) {
    const parsed: Wire<PitchContent> = JSON.parse(JSON.stringify(buildPitch(database, featureId, today)));
    return parsed;
  }
  const found: PitchVersion | undefined = frozenVersions(database, featureId).find((item: PitchVersion): boolean => item.version === version);
  if (found === undefined) {
    throw new ConflictError(`No frozen version ${version} of this pitch`);
  }
  return found.content;
}

function buildPitch(database: DatabaseSync, featureId: string, today: IsoDate): PitchContent {
  const view: FeatureView = getFeature(database, featureId);
  const initiative: Initiative = requireInitiative(database, view.feature.initiativeId);
  const brief: Brief = getBrief(database, featureId);
  const sizing: SizingView = getSizing(database, featureId);
  return {
    featureId: featureId,
    featureName: view.feature.name,
    productName: view.product.name,
    question: initiative.question,
    brief: briefAnswers(brief),
    aimsToImprove: brief.targets.current?.metrics ?? [],
    sizing: sizing,
    results: canRun(sizing) ? runSizing(database, featureId) : null,
    evidence: evidenceOf(listSuggestions(database, initiative.id, "accepted")),
    considered: consideredOf(database, featureId, initiative.id),
    goals: getFeatureGoals(database, featureId),
    builtOn: today,
  };
}

function canRun(sizing: SizingView): boolean {
  for (const gap of sizing.missing) {
    if (gap.kind === "rollout" || gap.kind === "settle" || gap.kind === "factor" || gap.kind === "cost-month") {
      return false;
    }
  }
  return true;
}

function briefAnswers(brief: Brief): Record<BriefQuestion, string | null> {
  const answers: Partial<Record<BriefQuestion, string | null>> = {};
  for (const question of BRIEF_QUESTIONS) {
    answers[question] = brief.answers[question].current?.text ?? null;
  }
  return {
    customer: answers.customer ?? null,
    need: answers.need ?? null,
    value: answers.value ?? null,
    ask: answers.ask ?? null,
    change: answers.change ?? null,
  };
}

function evidenceOf(accepted: Suggestion[]): PitchEvidence[] {
  const evidence: PitchEvidence[] = [];
  for (const suggestion of accepted) {
    const payload: Suggestion["payload"] = suggestion.payload;
    if (payload.kind !== "driver-evidence") {
      continue;
    }
    evidence.push({
      id: suggestion.id,
      lever: payload.lever,
      title: payload.title,
      finding: payload.finding,
      strength: payload.strength,
      quote: payload.quote,
      sources: payload.sources,
      date: payload.date,
    });
  }
  return evidence;
}

const QUESTION_CATEGORIES: InsightCategory[] = ["cfo-question", "challenge"];

function consideredOf(database: DatabaseSync, featureId: string, initiativeId: string): PitchConsidered {
  const insights: Insight[] = listInsights(database, initiativeId);
  const briefRisks: GapItem[] = [];
  for (const item of getMissing(database, featureId).items) {
    if (isGap(item)) {
      briefRisks.push(item);
    }
  }
  let dismissed: number = 0;
  for (const suggestion of listSuggestions(database, initiativeId, "rejected")) {
    if (suggestion.payload.kind.startsWith("sizing-") || suggestion.payload.kind === "driver-evidence" || suggestion.payload.kind === "insight") {
      dismissed += 1;
    }
  }
  return {
    questions: insights.filter((insight: Insight): boolean => QUESTION_CATEGORIES.includes(insight.category)),
    risks: insights.filter((insight: Insight): boolean => insight.category === "risk"),
    analogues: insights.filter((insight: Insight): boolean => insight.category === "competitor"),
    briefRisks: briefRisks,
    dismissed: dismissed,
  };
}

function isGap(item: MissingItem): item is GapItem {
  return item.kind === "gap";
}

// Frozen versions, read back from their JSON. It's our own record, written
// by freezePitch from a checked case, so it's trusted as that shape.
function frozenVersions(database: DatabaseSync, featureId: string): PitchVersion[] {
  const versions: PitchVersion[] = [];
  for (const stored of readPitchVersions(database, featureId)) {
    const content: Wire<PitchContent> = withPaybackTarget(JSON.parse(stored.content));
    versions.push({ version: stored.version, frozenOn: stored.frozenOn, frozenBy: stored.frozenBy, content: content });
  }
  return versions;
}

// Versions frozen before 2026-12-04 kept the bar's month as
// `targetPaybackMonth`; read it as a target with no goal behind it.
function withPaybackTarget(content: Wire<PitchContent>): Wire<PitchContent> {
  const old: { targetPaybackMonth?: number } = content.sizing as { targetPaybackMonth?: number };
  if (content.sizing.paybackTarget === undefined && old.targetPaybackMonth !== undefined) {
    const target: Wire<PaybackTarget> = { month: old.targetPaybackMonth, goal: null };
    content.sizing.paybackTarget = target;
    if (content.results !== null) {
      content.results.paybackTarget = target;
    }
  }
  return content;
}

// For the Excel sheet and the page: a driver's or a cost's view, as JSON.
export type PitchDriver = Wire<DriverSizingView>;
export type PitchCost = Wire<CostView>;
