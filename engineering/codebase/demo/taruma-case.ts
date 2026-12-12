import type { AssumptionKey, Confidence, EvidenceType } from "../src/domain/assumption.ts";
import type { Initiative } from "../src/domain/initiative.ts";
import type { SuggestionPayload } from "../src/domain/suggestion.ts";
import { decimalFromString } from "../src/model/decimal.ts";

// Tarumã's "Pix through the chatbot" case (definitions/03-ideation/demo-scenario.md).
// EVERYTHING here is fictional (core principle 6): the company, its people,
// its data and the research firm. Real banks appear only as market context
// from definitions/04-research/desk-research/pix-ai-chatbot-research.md.
//
// Values are written as text in the model's units: fractions per month
// (0.985 = 98.5%), BRL per month.

export const DEMO_INITIATIVE: Initiative = {
  id: "taruma-pix-chatbot",
  name: "Tarumã · Pix through the chatbot",
  question: "Is Pix through our in-app chatbot a good idea, and how do I defend it to the CFO?",
  template: "retention",
  horizonMonths: 36,
  launchMonth: 4,
  targetPaybackMonth: 24,
  createdOn: "2026-10-20",
};

export const PM: string = "Ana Souza (PM)";
const DATA: string = "Bruno Lima (Data)";
const FINANCE: string = "Carla Mendes (Finance)";
const RISK: string = "Diego Rocha (Risk)";
const ENGINEERING: string = "Elisa Prado (Engineering)";

export interface DemoEvidence {
  type: EvidenceType;
  description: string;
  reference: string;
}

export interface DemoAssumption {
  key: AssumptionKey;
  // [pessimistic, base, optimistic]
  values: [string, string, string];
  confidence: Confidence;
  owner: string;
  customer: string;
  need: string;
  reason: string;
  evidence: DemoEvidence[];
}

const ACTIVE: string = "Active account holders";
const CHATBOT_USERS: string = "Active customers who use the in-app chatbot";
const FEATURE_USERS: string = "Chatbot users who send Pix by chat";
const NOT_A_CUSTOMER_NEED: string = "Not a customer need: an operating cost of the initiative";

const SURVEY: string = "Survey 'Paying by chat', contracted research firm (fictional), n = 1,200, Sept 2026";
const FOCUS_GROUPS: string = "Focus groups 'Trusting a bot with money' (fictional), 6 groups, Oct 2026";

export const DEMO_ASSUMPTIONS: DemoAssumption[] = [
  {
    key: "activeCustomersAtStart",
    values: ["4000000", "4000000", "4000000"],
    confidence: "high",
    owner: DATA,
    customer: ACTIVE,
    need: "Keep their everyday account with Tarumã",
    reason: "Active base at the end of September 2026",
    evidence: [
      { type: "historical-data", description: "4.0 million accounts with a transaction in the last 30 days", reference: "BI dashboard 'Active base', 2026-09-30" },
    ],
  },
  {
    key: "baselineMonthlyRetention",
    values: ["0.983", "0.985", "0.987"],
    confidence: "high",
    owner: DATA,
    customer: ACTIVE,
    need: "Keep their everyday account with Tarumã",
    reason: "12-month average, with the range seen month to month",
    evidence: [
      { type: "historical-data", description: "Monthly retention averaged 98.5% over the last 12 months (min 98.3%, max 98.7%)", reference: "BI dashboard 'Retention by month'" },
    ],
  },
  {
    key: "baselineRetentionTrendPerMonth",
    values: ["-0.0006", "-0.0003", "0"],
    confidence: "low",
    owner: PM,
    customer: ACTIVE,
    need: "Pay someone without hunting through menus, as big banks now allow",
    reason: "If we do nothing while competitors' assistants spread",
    evidence: [
      { type: "benchmark", description: "Nubank (since Dec 2024), Itaú (from Jul 2026) and Banco do Brasil (from Aug 2026) offer Pix through an AI assistant", reference: "definitions/04-research/desk-research/pix-ai-chatbot-research.md" },
      { type: "market-research", description: "In 4 of 6 groups, someone said they'd move their everyday account for 'paying by just asking'", reference: `${FOCUS_GROUPS}, p. 9` },
    ],
  },
  {
    key: "chatbotUserShare",
    values: ["0.3", "0.35", "0.4"],
    confidence: "high",
    owner: DATA,
    customer: CHATBOT_USERS,
    need: "Get things done by asking instead of navigating",
    reason: "Share of active customers who opened the chatbot in the last 90 days",
    evidence: [
      { type: "historical-data", description: "35% of active customers used the chatbot in the last 90 days", reference: "Chatbot analytics, Jul–Sep 2026" },
    ],
  },
  {
    key: "chatbotPixAdoption",
    values: ["0.2", "0.3", "0.4"],
    confidence: "medium",
    owner: PM,
    customer: FEATURE_USERS,
    need: "Send a Pix in one sentence",
    reason: "Logs show demand already; the survey sizes intent",
    evidence: [
      { type: "historical-data", description: "12% of chatbot conversations already ask to send a Pix, which the bot can't do today", reference: "Chatbot logs, Aug–Sep 2026" },
      { type: "market-research", description: "31% of chatbot users say they would send a Pix by chat", reference: `${SURVEY}, p. 14` },
    ],
  },
  {
    key: "retentionGainAmongFeatureUsers",
    values: ["0.004", "0.01", "0.012"],
    confidence: "medium",
    owner: PM,
    customer: FEATURE_USERS,
    need: "Pay someone in one sentence, without leaving the conversation",
    reason: "Internal data and the survey agree in direction; base set below the observed gap",
    evidence: [
      { type: "historical-data", description: "Chatbot users retain 1.4 points a month more than non-users (observational: they may simply be more engaged)", reference: "BI 'Retention: chatbot users vs non-users', 2026" },
      { type: "market-research", description: "22% of chatbot users say paying by chat would make them less likely to switch banks", reference: `${SURVEY}, p. 21` },
    ],
  },
  {
    key: "averageBalancePerCustomer",
    values: ["1800", "2000", "2200"],
    confidence: "high",
    owner: FINANCE,
    customer: ACTIVE,
    need: "Keep money in the account between payments",
    reason: "Average end-of-day balance of active accounts",
    evidence: [
      { type: "historical-data", description: "Average balance of active accounts: R$ 2,010 (Q3 2026)", reference: "Finance close, Q3 2026" },
    ],
  },
  {
    key: "monthlyYieldKeptOnBalances",
    values: ["0.006", "0.007", "0.008"],
    confidence: "medium",
    owner: FINANCE,
    customer: ACTIVE,
    need: "Keep money in the account between payments",
    reason: "Yield on safeguarded balances (BCB or federal bonds) after what we pay customers",
    evidence: [
      { type: "expert", description: "Treasury estimate of the net monthly yield kept on safeguarded balances", reference: "Treasury memo, Oct 2026" },
    ],
  },
  {
    key: "monthlyCardSpendPerCustomer",
    values: ["1100", "1200", "1300"],
    confidence: "high",
    owner: FINANCE,
    customer: ACTIVE,
    need: "Pay with the card day to day",
    reason: "Average monthly card spend of active accounts",
    evidence: [
      { type: "historical-data", description: "Average monthly card spend per active account: R$ 1,190 (Q3 2026)", reference: "Card processor report, Q3 2026" },
    ],
  },
  {
    key: "interchangeRate",
    values: ["0.0065", "0.007", "0.0075"],
    confidence: "high",
    owner: FINANCE,
    customer: ACTIVE,
    need: "Pay with the card day to day",
    reason: "Blended interchange on Tarumã's card portfolio",
    evidence: [
      { type: "historical-data", description: "Blended interchange 0.70% of spend in the last 12 months", reference: "Card processor report, Q3 2026" },
    ],
  },
  {
    key: "pixConversationsPerFeatureUserPerMonth",
    values: ["4", "3", "2.5"],
    confidence: "medium",
    owner: ENGINEERING,
    customer: FEATURE_USERS,
    need: "Send a Pix in one sentence",
    reason: "Pix by chat replaces some, not all, Pix sent from the app",
    evidence: [
      { type: "historical-data", description: "Active customers send 9 Pix a month on average; assume a third move to chat", reference: "Pix analytics, Q3 2026" },
    ],
  },
  {
    key: "aiCostPerConversation",
    values: ["0.15", "0.12", "0.1"],
    confidence: "medium",
    owner: ENGINEERING,
    customer: FEATURE_USERS,
    need: NOT_A_CUSTOMER_NEED,
    reason: "Vendor price × tokens measured in the prototype, plus margin",
    evidence: [
      { type: "benchmark", description: "Prototype used about 2,400 tokens per Pix conversation; vendor list price applied", reference: "Engineering spike notes, Oct 2026" },
    ],
  },
  {
    key: "pixValuePerFeatureUserPerMonth",
    values: ["450", "400", "350"],
    confidence: "low",
    owner: RISK,
    customer: FEATURE_USERS,
    need: "Send a Pix in one sentence",
    reason: "Low limit per transaction in version 1",
    evidence: [],
  },
  {
    key: "fraudAndErrorLossRate",
    values: ["0.001", "0.0005", "0.0003"],
    confidence: "medium",
    owner: RISK,
    customer: FEATURE_USERS,
    need: NOT_A_CUSTOMER_NEED,
    reason: "Twice the app's Pix loss rate, for a new and irreversible channel",
    evidence: [
      { type: "guess", description: "No history for chatbot-initiated Pix; set at 2× the app's loss rate", reference: "Risk team estimate" },
    ],
  },
  {
    key: "squadMonthlyCost",
    values: ["140000", "120000", "110000"],
    confidence: "high",
    owner: PM,
    customer: FEATURE_USERS,
    need: NOT_A_CUSTOMER_NEED,
    reason: "Added a product designer after the security review",
    evidence: [
      { type: "historical-data", description: "Salaries of a 6-person squad (4 engineers, 1 designer, 1 PM) in the 2027 HR budget", reference: "HR budget 2027, v2" },
    ],
  },
  {
    key: "payrollChargeRate",
    values: ["0.8", "0.8", "0.8"],
    confidence: "high",
    owner: FINANCE,
    customer: FEATURE_USERS,
    need: NOT_A_CUSTOMER_NEED,
    reason: "Standard payroll charges for CLT employees",
    evidence: [
      { type: "historical-data", description: "Payroll charges were 79.6% of salaries in 2025", reference: "Finance close, 2025" },
    ],
  },
  {
    key: "revenueTaxRate",
    values: ["0.1125", "0.1125", "0.1125"],
    confidence: "medium",
    owner: FINANCE,
    customer: ACTIVE,
    need: NOT_A_CUSTOMER_NEED,
    reason: "PIS/COFINS plus ISS on this revenue mix; to confirm with the tax team",
    evidence: [
      { type: "expert", description: "Tax advisor: 9.25% PIS/COFINS + 2% ISS for float and interchange revenue (to confirm)", reference: "Email from the tax advisor, Oct 2026" },
    ],
  },
  {
    key: "oneOffSecurityCost",
    values: ["400000", "300000", "250000"],
    confidence: "low",
    owner: RISK,
    customer: FEATURE_USERS,
    need: NOT_A_CUSTOMER_NEED,
    reason: "Pen test, BCB Pix security requirements, legal review",
    evidence: [],
  },
];

// An earlier value, to show that history is kept (core principle 2).
export const DEMO_EARLIER_SQUAD_COST: [string, string, string] = ["120000", "100000", "95000"];

// What Claude proposed through MCP, waiting in the inbox.
export const DEMO_SUGGESTIONS: SuggestionPayload[] = [
  {
    kind: "insight",
    category: "initiative-type",
    title: "Defensive initiative: use the retention template",
    detail: "Pix is free for individuals, so the value is indirect: keeping customers who would otherwise move to banks that already offer it.",
    sources: [],
  },
  // Three analogues (PRD 05, FR15), one per bank, from the desk research
  // (definitions/04-research/desk-research/pix-ai-chatbot-research.md).
  // Public launches, quoted as found; nothing about their results is known,
  // and the cards don't claim any.
  {
    kind: "insight",
    category: "competitor",
    title: "Nubank: Pix through its AI assistant since December 2024",
    detail: "In the app and on WhatsApp, by text, voice or image, with reported limits of R$ 800 per transaction and R$ 2,400 a day. For Tarumã: the biggest digital rival set the expectation two years ago, and its low limits are the same mitigation the wrong-recipient risk calls for.",
    sources: [
      "https://international.nubank.com.br/pt-br/consumidores/pix-com-inteligencia-artificial-agora-no-app-e-whatsapp-do-nu/",
      "https://www.baguete.com.br/noticias/nubank-tem-assistente-de-ia-para-pix",
    ],
  },
  {
    kind: "insight",
    category: "competitor",
    title: "Itaú: Pix by voice in its ia.i assistant, rolling out since July 2026",
    detail: "300,000 clients first, all clients by December 2026; the assistant asks for an explicit OK before sending. For Tarumã: an explicit confirmation step is becoming the norm, and the confirmation screen is a gap in the brief.",
    sources: [
      "https://itforum.com.br/noticias/itau-libera-ia-i-assistente-de-ia-no-app-para-300-mil-clientes/",
      "https://www.letsmoney.com.br/noticias/itau-ia-i-assistente-app/",
    ],
  },
  {
    kind: "insight",
    category: "competitor",
    title: "Banco do Brasil: Pix from a natural-language request since August 2026",
    detail: "Meu Assistente BB, in the app, for all clients by the end of September 2026; no confirmed WhatsApp Pix. For Tarumã: by the time it launches, its customers can already do this at the big banks, which is why the case is defensive (retention), not new revenue.",
    sources: ["https://tvsimbrasil.com.br/tecnologia/noticia/2026/08/25/banco-brasil-app-assistente-ia-pix-cartao"],
  },
  {
    kind: "insight",
    category: "cfo-question",
    title: "Pix is free for individuals. Where's the money?",
    detail: "Answer with the retention bridge: customers kept × (float income + interchange), against squad, AI and fraud costs.",
    sources: [],
  },
  {
    kind: "insight",
    category: "cfo-question",
    title: "Chatbot users already stay longer. Is that the feature, or your most engaged customers?",
    detail: "The internal gap is observational. Show the break-even gain instead, and propose a pilot with a control group to measure it.",
    sources: [],
  },
  {
    kind: "insight",
    category: "risk",
    title: "A Pix sent to the wrong person can't be reversed",
    detail: "MED only covers fraud, not mistakes. Mitigation: always show recipient name and key before the customer confirms, and a low limit per transaction in version 1.",
    sources: [],
  },
  // Value sizing, goals with evidence (PRD 05, section R): what the
  // analyst would bring for the retention driver and the costs, waiting for
  // Ana. The evidence is Tarumã's own (fictional) data; the goal halves the
  // observed gap, as the old benchmark card did, and cites both cards (its
  // ids are filled in by load-demo.ts once the evidence is in).
  {
    kind: "driver-evidence",
    lever: "monthlyRetention",
    evidenceKind: "own-data",
    title: "Chatbot users retain 1.4 points a month more than non-users",
    finding: "Monthly retention of customers who use the chatbot is 1.4 points above those who don't, over 2026.",
    strength: "observational",
    country: "same",
    customers: "same",
    product: "same",
    onDriverScale: "At most +1.4 pt a month among feature users; observational, so part of it is who chooses the chatbot. Halved, +0.7 pt is a defensible base.",
    quote: "Chatbot users: 1.4 pp higher monthly retention than non-users (2026 average).",
    sources: ["BI 'Retention: chatbot users vs non-users' (fictional)"],
    date: "2026",
  },
  {
    kind: "driver-evidence",
    lever: "monthlyRetention",
    evidenceKind: "own-data",
    title: "22% of chatbot users say paying by chat would make them less likely to switch banks",
    finding: "Contracted survey 'Paying by chat', n = 1,200: 22% of chatbot users less likely to switch; 31% would send a Pix by chat.",
    strength: "survey",
    country: "same",
    customers: "same",
    product: "same",
    onDriverScale: "Stated intent: supports the direction, not the size; reach is at most about a third of chatbot users.",
    quote: "22% would be less likely to switch banks if they could pay by chat; 31% would send a Pix by chat.",
    sources: [`${SURVEY}, pp. 14 and 21`],
    date: "2026",
  },
  // The analyst's first draft of the whole sizing (founder, 2026-12-02),
  // shown in place for Ana to tweak with the model. The goal halves the
  // observed gap and cites both evidence cards (their ids are filled in by
  // load-demo.ts).
  {
    kind: "sizing-draft",
    rollout: { launchMonth: 4, adoptionMonths: 6 },
    goals: [
      {
        lever: "monthlyRetention",
        factors: [
          { id: "chatbotUsers", name: "Customers who use the chatbot", unit: "share", why: "Only chatbot users can pay by chat" },
          { id: "payByChat", name: "Chatbot users who send Pix by chat", unit: "share", why: "The survey's 31% is the ceiling; adoption is the case's biggest doubt" },
          { id: "gain", name: "Retention gain among them", unit: "rate", why: "The effect the pilot's control group will measure" },
        ],
        values: [
          { factorId: "chatbotUsers", why: "Chatbot logs: about a third of active customers use it monthly.", values: { pessimistic: decimalFromString("0.3"), base: decimalFromString("0.35"), optimistic: decimalFromString("0.4") } },
          { factorId: "payByChat", why: "The survey's 31% would send a Pix by chat; adoption ramps below that.", values: { pessimistic: decimalFromString("0.2"), base: decimalFromString("0.3"), optimistic: decimalFromString("0.4") } },
          { factorId: "gain", why: "Half the observed 1.4-point gap, since it's observational.", values: { pessimistic: decimalFromString("0.003"), base: decimalFromString("0.007"), optimistic: decimalFromString("0.012") } },
        ],
        settleMonths: 3,
        cites: [],
        // Base scenario once in place: 98.5% + 35% × 30% × 0.7 pt ≈ 98.57%,
        // reached once adoption (launch in month 4, six months) is complete:
        // month 9.
        target: { value: decimalFromString("0.9857"), byMonth: 9 },
      },
    ],
    costs: [
      {
        name: "Squad",
        costKind: "monthly",
        factors: [
          { id: "people", name: "People", unit: "count", why: "The staffing plan's squad" },
          { id: "dedication", name: "Time on this feature", unit: "share", why: "Full-time while it's built and run" },
          { id: "hours", name: "Hours a month", unit: "count", why: "" },
          { id: "costPerHour", name: "Cost per hour, payroll charges included", unit: "brl", why: "Salary × 1.8 for Brazilian payroll charges" },
        ],
        values: [
          { factorId: "people", why: "The staffing plan's squad.", values: { pessimistic: decimalFromString("6"), base: decimalFromString("5"), optimistic: decimalFromString("5") } },
          { factorId: "dedication", why: "Full-time while built and run.", values: { pessimistic: decimalFromString("1"), base: decimalFromString("1"), optimistic: decimalFromString("0.9") } },
          { factorId: "hours", why: "A standard month.", values: { pessimistic: decimalFromString("160"), base: decimalFromString("160"), optimistic: decimalFromString("160") } },
          { factorId: "costPerHour", why: "Salary × 1.8 for payroll charges.", values: { pessimistic: decimalFromString("262.5"), base: decimalFromString("270"), optimistic: decimalFromString("275") } },
        ],
        month: null,
        endMonth: null,
      },
      {
        name: "AI conversations",
        costKind: "per-customer",
        factors: [
          { id: "chatbotUsers", name: "Customers who use the chatbot", unit: "share", why: "" },
          { id: "payByChat", name: "Who send Pix by chat", unit: "share", why: "" },
          { id: "conversations", name: "Pix conversations a month", unit: "count", why: "" },
          { id: "costPer", name: "Cost per conversation", unit: "brl", why: "" },
        ],
        values: [
          { factorId: "chatbotUsers", why: "Chatbot logs: about a third of active customers use it monthly.", values: { pessimistic: decimalFromString("0.3"), base: decimalFromString("0.35"), optimistic: decimalFromString("0.4") } },
          { factorId: "payByChat", why: "The survey's 31% would send a Pix by chat; adoption ramps below that.", values: { pessimistic: decimalFromString("0.2"), base: decimalFromString("0.3"), optimistic: decimalFromString("0.4") } },
          { factorId: "conversations", why: "Today's chatbot logs.", values: { pessimistic: decimalFromString("4"), base: decimalFromString("3"), optimistic: decimalFromString("2.5") } },
          { factorId: "costPer", why: "The AI vendor's price list.", values: { pessimistic: decimalFromString("0.15"), base: decimalFromString("0.12"), optimistic: decimalFromString("0.1") } },
        ],
        month: null,
        endMonth: null,
      },
      {
        name: "Fraud and error losses",
        costKind: "per-customer",
        factors: [
          { id: "chatbotUsers", name: "Customers who use the chatbot", unit: "share", why: "" },
          { id: "payByChat", name: "Who send Pix by chat", unit: "share", why: "" },
          { id: "pixValue", name: "Pix sent by chat a month", unit: "brl", why: "" },
          { id: "lossRate", name: "Lost to fraud and errors", unit: "share", why: "" },
        ],
        values: [
          { factorId: "chatbotUsers", why: "Chatbot logs: about a third of active customers use it monthly.", values: { pessimistic: decimalFromString("0.3"), base: decimalFromString("0.35"), optimistic: decimalFromString("0.4") } },
          { factorId: "payByChat", why: "The survey's 31% would send a Pix by chat; adoption ramps below that.", values: { pessimistic: decimalFromString("0.2"), base: decimalFromString("0.3"), optimistic: decimalFromString("0.4") } },
          { factorId: "pixValue", why: "Average Pix by chat in the survey.", values: { pessimistic: decimalFromString("450"), base: decimalFromString("400"), optimistic: decimalFromString("350") } },
          { factorId: "lossRate", why: "The fraud team's 2025 Pix losses.", values: { pessimistic: decimalFromString("0.001"), base: decimalFromString("0.0005"), optimistic: decimalFromString("0.0003") } },
        ],
        month: null,
        endMonth: null,
      },
      {
        name: "Security and compliance",
        costKind: "one-off",
        factors: [{ id: "amount", name: "Pen test, BCB Pix security requirements, legal review", unit: "brl", why: "" }],
        values: [{ factorId: "amount", why: "The security team's estimate.", values: { pessimistic: decimalFromString("400000"), base: decimalFromString("300000"), optimistic: decimalFromString("250000") } }],
        month: 1,
        endMonth: null,
      },
    ],
    confidence: "low",
    rationale:
      "Retention: half the observed 1.4-point gap among chatbot users who pay by chat, since it's observational and stated intent overstates behavior; reach from the chatbot logs and the survey's 31%. Launch after a quarter of build and security work, then six months to reach users, as Itaú's staged rollout suggests. Costs from the staffing plan, the AI vendor's prices and the fraud team's Pix losses.",
    sources: [
      "BI 'Retention: chatbot users vs non-users' (fictional)",
      `${SURVEY}, pp. 14 and 21`,
      "https://itforum.com.br/noticias/itau-libera-ia-i-assistente-de-ia-no-app-para-300-mil-clientes/",
      "Staffing plan, AI vendor price list, fraud team's 2025 Pix loss report (fictional)",
    ],
  },
  {
    kind: "evidence",
    key: "fraudAndErrorLossRate",
    type: "benchmark",
    description: "Public reports put losses on assistant-initiated Pix below app Pix in the first year, helped by low limits",
    reference: "Desk research summary, to be checked against primary sources",
  },
];
