import type { EvidenceProposal, GapProposal } from "../src/domain/suggestion.ts";

// The brief's demo data (PRD 03). EVERYTHING here is fictional (core
// principle 6). The brief itself starts empty: Ana fills it live.

// The company's bar, entered by Rafael (Head of Product) as the goal
// Finance set: every feature must pay back within a year. The Pix case's
// base scenario pays back in month 16, so it misses the bar, and Ana says
// why it's still worth doing.
export const DEMO_COMPANY_BAR_MONTHS: number = 12;

// What the analyst would find in the contracted survey
// (demo/research/survey-paying-by-chat.md), with its pages. Loaded only with
// `npm run demo -- --fallback`, for when Claude can't run live (PRD 03,
// section 9).
export const FALLBACK_FINDINGS: EvidenceProposal[] = [
  {
    kind: "evidence",
    key: "chatbotPixAdoption",
    type: "market-research",
    description: "31% of chatbot users say they would send a Pix by chat.",
    reference: "Survey · Paying by chat, p. 14 (stated intent)",
  },
  {
    kind: "evidence",
    key: "chatbotPixAdoption",
    type: "market-research",
    description: "Only 40–60% of stated intent usually turns into use in the first year.",
    reference: "Survey · Paying by chat, p. 14 (note from the research firm)",
  },
  {
    kind: "evidence",
    key: "retentionGainAmongFeatureUsers",
    type: "market-research",
    description: "22% of chatbot users say paying by chat would make them less likely to switch banks: a stated attitude, not behavior.",
    reference: "Survey · Paying by chat, p. 21",
  },
];

// The four gaps of the approved mock, the confirmation screen among them.
export const FALLBACK_GAPS: GapProposal[] = [
  {
    kind: "gap",
    title: "Retention evidence",
    why: "Internal data is observational: engaged customers both use the chatbot and stay. It decides the payback.",
    how: "Plan a pilot with a control group.",
    screenRequest: null,
  },
  {
    kind: "gap",
    title: "The confirmation screen",
    why: "It decides how many customers drop off before the Pix is sent, which sets adoption.",
    how: "Attach one screen of the confirmation step.",
    screenRequest: { step: "Confirming the Pix", assumption: "chatbotPixAdoption" },
  },
  {
    kind: "gap",
    title: "Fraud and error loss rate",
    why: "There is no history for Pix started by a chatbot.",
    how: "Ask Risk for a benchmark from comparable payment flows.",
    screenRequest: null,
  },
  {
    kind: "gap",
    title: "AI cost per conversation",
    why: "A new cost line on the chatbot platform.",
    how: "Vendor price list times the tokens of a typical Pix conversation.",
    screenRequest: null,
  },
];
