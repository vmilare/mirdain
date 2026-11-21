import type { InsightCategory, SuggestionPayload } from "./suggestion.ts";

// ---- The analyst's cards in value ideation (PRD 05, R2; founder,
// 2026-11-20: four kinds for the demo) ----
//
// - analogue: who did something similar, what happened, how this company
//   differs (stored as an insight about a competitor);
// - benchmark: three values for one of the feature's assumptions, with a
//   source and date (a values proposal);
// - challenge: what the CFO will ask (a CFO question or a challenge);
// - risk: what can go wrong.
// Adopting a benchmark changes the case; adopting the others files them as
// considered, for the pitch to cite.
export type CardKind = "analogue" | "benchmark" | "challenge" | "risk";

// The card a stored proposal shows as in ideation, or null if it belongs
// elsewhere (the brief's gaps and evidence, the lever map's ranges and
// links) or isn't one of the four (the template hint).
export function cardKindOf(payload: SuggestionPayload): CardKind | null {
  switch (payload.kind) {
    case "assumption-values":
      return "benchmark";
    case "insight":
      return kindOfInsight(payload.category);
    case "evidence":
    case "gap":
    case "lever-range":
    case "lever-link":
      return null;
  }
}

function kindOfInsight(category: InsightCategory): CardKind | null {
  switch (category) {
    case "competitor":
      return "analogue";
    case "cfo-question":
    case "challenge":
      return "challenge";
    case "risk":
      return "risk";
    case "initiative-type":
      return null;
  }
}
