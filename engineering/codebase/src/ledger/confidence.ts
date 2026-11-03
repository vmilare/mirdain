import type { Assumption, Confidence, Evidence, EvidenceType } from "../domain/assumption.ts";

// F7: the tool *suggests* a confidence level from the evidence, the owner
// *sets* it, and the tool flags the gap. The flag is what a CFO would
// otherwise point out in the meeting.

// The suggested confidence for each evidence type on its own
// (definitions/03-ideation/4-feature-set.md, F7 table; "low–medium" rounds down).
const CONFIDENCE_BY_EVIDENCE: Record<EvidenceType, Confidence> = {
  guess: "low",
  benchmark: "low",
  expert: "low",
  "market-research": "medium",
  interviews: "medium",
  "customer-behavior": "high",
  "historical-data": "high",
};

const CONFIDENCE_RANK: Record<Confidence, number> = { low: 0, medium: 1, high: 2 };

export interface NoEvidenceFlag {
  kind: "no-evidence";
}

export interface ConfidenceAboveEvidenceFlag {
  kind: "confidence-above-evidence";
  set: Confidence;
  suggested: Confidence;
}

// Internal data can show that feature users stay longer, not that the
// feature *makes* them stay: engaged customers do both. Only a test with a
// control group (customer behavior) shows cause.
export interface EffectWithoutControlledTestFlag {
  kind: "effect-without-controlled-test";
}

export type AssumptionFlag = NoEvidenceFlag | ConfidenceAboveEvidenceFlag | EffectWithoutControlledTestFlag;

// The strongest piece of evidence decides. For an effect, historical data is
// observational, so on its own it only supports "medium".
export function suggestConfidence(evidence: Evidence[], measuresEffect: boolean): Confidence {
  let best: Confidence = "low";
  for (const item of evidence) {
    let fromItem: Confidence = CONFIDENCE_BY_EVIDENCE[item.type];
    if (measuresEffect && item.type === "historical-data") {
      fromItem = "medium";
    }
    if (CONFIDENCE_RANK[fromItem] > CONFIDENCE_RANK[best]) {
      best = fromItem;
    }
  }
  return best;
}

export function findAssumptionFlags(assumption: Assumption): AssumptionFlag[] {
  const flags: AssumptionFlag[] = [];
  if (assumption.evidence.length === 0) {
    flags.push({ kind: "no-evidence" });
  }

  const set: Confidence = assumption.current.confidence;
  const suggested: Confidence = suggestConfidence(assumption.evidence, assumption.measuresEffect);
  if (CONFIDENCE_RANK[set] > CONFIDENCE_RANK[suggested]) {
    flags.push({ kind: "confidence-above-evidence", set: set, suggested: suggested });
  }

  const hasControlledTest: boolean = assumption.evidence.some(
    (item: Evidence): boolean => item.type === "customer-behavior",
  );
  if (assumption.measuresEffect && !hasControlledTest) {
    flags.push({ kind: "effect-without-controlled-test" });
  }
  return flags;
}
