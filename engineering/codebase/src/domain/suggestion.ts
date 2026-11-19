import type { AssumptionKey, Confidence, EvidenceType, IsoDate, ScenarioValues } from "./assumption.ts";

// F21: everything the AI proposes lands here first. Nothing reaches the case
// until a person accepts it and becomes its owner (core principle 3).

// Values for an assumption, for all three scenarios, with the F7 grounding.
export interface AssumptionValuesProposal {
  kind: "assumption-values";
  key: AssumptionKey;
  customer: string;
  need: string;
  values: ScenarioValues;
  confidence: Confidence;
  rationale: string;
}

// A piece of evidence for an assumption, e.g. a survey finding with its page
// (F22).
export interface EvidenceProposal {
  kind: "evidence";
  key: AssumptionKey;
  type: EvidenceType;
  description: string;
  reference: string;
}

// Things that aren't numbers: a competitor that already offers it (F18), a
// risk (F20), a question the CFO will ask (F10), the initiative type (F19),
// a challenge to an assumption (F10).
export type InsightCategory = "competitor" | "risk" | "cfo-question" | "initiative-type" | "challenge";

export interface InsightProposal {
  kind: "insight";
  category: InsightCategory;
  title: string;
  detail: string;
  // Links or document references. Empty only when the AI is reasoning, not
  // reporting a fact.
  sources: string[];
}

// PRD 03, R7 and R9: something the case still lacks, why it matters, and
// the assumption it would change (null when it isn't about a number). It
// doesn't say how or from whom to get it: the analyst can't know who holds
// the information in the company; finding it is the PM's job (decision log,
// 2026-11-18). A screen request is a gap the analyst can only close by
// seeing one more screen: it names the step it can't see.
export interface ScreenRequest {
  step: string;
  assumption: AssumptionKey;
}

export interface GapProposal {
  kind: "gap";
  title: string;
  why: string;
  assumption: AssumptionKey | null;
  screenRequest: ScreenRequest | null;
}

export type SuggestionPayload = AssumptionValuesProposal | EvidenceProposal | InsightProposal | GapProposal;

export type SuggestionStatus = "pending" | "accepted" | "rejected";

export interface Suggestion {
  id: number;
  initiativeId: string;
  payload: SuggestionPayload;
  // Who proposed it, e.g. "Claude (MCP)".
  proposedBy: string;
  createdOn: IsoDate;
  status: SuggestionStatus;
  // Set when a person accepts or rejects it.
  decidedBy: string | null;
  decidedOn: IsoDate | null;
}

// An accepted insight. It has a human owner, like an assumption.
export interface Insight {
  id: number;
  initiativeId: string;
  category: InsightCategory;
  title: string;
  detail: string;
  sources: string[];
  owner: string;
  acceptedOn: IsoDate;
}
