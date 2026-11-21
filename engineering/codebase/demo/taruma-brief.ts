import type { EvidenceProposal, GapProposal } from "../src/domain/suggestion.ts";
import { decimalFromString } from "../src/model/decimal.ts";
import type { ValuationChange } from "../src/service/valuation-service.ts";

// The brief's demo data (PRD 03). EVERYTHING here is fictional (core
// principle 6). The brief itself starts empty: Ana fills it live.

// The company's bar, entered by Rafael (Head of Product) as the goal
// Finance set: every feature must pay back within a year. The Pix case's
// base scenario pays back in month 16, so it misses the bar, and Ana says
// why it's still worth doing.
export const DEMO_COMPANY_BAR_MONTHS: number = 12;

// The company's valuation settings (PRD 05, R9), entered by Rafael beside
// the bar. Fictional (core principle 6): a discount rate a Brazilian
// scale-up might use with the Selic near 15%, and a multiple in the range of
// listed digital banks.
export const DEMO_VALUATION: ValuationChange = {
  annualDiscountRate: decimalFromString("0.2"),
  evSalesMultiple: decimalFromString("4"),
  source: "Tarumã's 2027 budget memo (fictional): 20% a year; listed Brazilian digital banks, EV/Sales summary (fictional), Oct 2026: 4×",
};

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
// Each names the assumption it would change; none says who to ask (that's
// the PM's job, decision log 2026-11-18).
export const FALLBACK_GAPS: GapProposal[] = [
  {
    kind: "gap",
    title: "Retention evidence",
    why: "Internal data is observational: engaged customers both use the chatbot and stay. The retention gain decides the payback.",
    assumption: "retentionGainAmongFeatureUsers",
    screenRequest: null,
  },
  {
    kind: "gap",
    title: "The confirmation screen",
    why: "It decides how many customers drop off before the Pix is sent, which sets adoption.",
    assumption: "chatbotPixAdoption",
    screenRequest: { step: "Confirming the Pix", assumption: "chatbotPixAdoption" },
  },
  {
    kind: "gap",
    title: "Fraud and error loss rate",
    why: "There is no history for Pix started by a chatbot, and the loss rate is a cost on every Pix sent.",
    assumption: "fraudAndErrorLossRate",
    screenRequest: null,
  },
  {
    kind: "gap",
    title: "AI cost per conversation",
    why: "A new cost line on the chatbot platform, with no price agreed yet.",
    assumption: "aiCostPerConversation",
    screenRequest: null,
  },
];
