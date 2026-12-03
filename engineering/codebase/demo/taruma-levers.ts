import type { LeverLinkProposal, LeverRangeProposal } from "../src/domain/suggestion.ts";
import { decimalFromString } from "../src/model/decimal.ts";

// The lever map's demo proposals (PRD 04), loaded only with
// `npm run demo -- --fallback`, for when Claude can't run live. Every
// figure and source is FICTIONAL (core principle 6), and says so.

// Benchmarks for the levers whose own history can't give a plausible range:
// retention's year moved only 0.3 points; interchange and the tax rate never
// moved, so they'd fall back to an unsourced ±10%.
export const FALLBACK_LEVER_RANGES: LeverRangeProposal[] = [
  {
    kind: "lever-range",
    lever: "monthlyRetention",
    low: decimalFromString("0.975"),
    high: decimalFromString("0.99"),
    source: "Digital accounts in Brazil, churn study (fictional)",
    date: "2025",
    why: "Brazilian digital accounts lose 1% to 2.5% of active customers a month; Tarumã sits in the middle.",
  },
  {
    kind: "lever-range",
    lever: "interchangeRate",
    low: decimalFromString("0.005"),
    high: decimalFromString("0.007"),
    source: "Central Bank rules on prepaid and debit card interchange, summary (fictional)",
    date: "2025",
    why: "Interchange can't go above the regulatory cap; card mix toward debit could pull it down to 0.5%.",
  },
  {
    kind: "lever-range",
    lever: "revenueTaxRate",
    low: decimalFromString("0.1125"),
    high: decimalFromString("0.1125"),
    source: "PIS/COFINS and ISS on a payment institution's revenue (fictional summary)",
    date: "2026",
    why: "Set by law: it doesn't move with anything the product does.",
  },
  {
    kind: "lever-range",
    lever: "retentionTrendPerMonth",
    low: decimalFromString("-0.0006"),
    high: decimalFromString("0"),
    source: "Analyst estimate from competitors' assistant launches (fictional)",
    date: "2026",
    why: "From no further erosion to twice last year's, as rivals launch chat assistants.",
  },
];

// The levers the Pix feature moves.
export const FALLBACK_LEVER_LINKS: LeverLinkProposal[] = [
  {
    kind: "lever-link",
    lever: "monthlyRetention",
    direction: "up",
    why: "Paying by chat is the reason the case expects feature users to stay longer.",
  },
  {
    kind: "lever-link",
    lever: "costToServePerUser",
    direction: "up",
    why: "AI conversations and fraud and error losses add to what each Pix-by-chat user costs.",
  },
];
