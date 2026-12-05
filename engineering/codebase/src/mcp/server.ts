import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import en from "../../web/locales/en.json" with { type: "json" };
import { APP_NAME } from "../config/app.ts";
import type { Assumption, AssumptionKey, Confidence, EvidenceType, IsoDate } from "../domain/assumption.ts";
import type { InsightCategory, SuggestionStatus } from "../domain/suggestion.ts";
import { RETENTION_ASSUMPTION_KEYS, RETENTION_TEMPLATE } from "../ledger/retention-template.ts";
import { SCENARIO_NAMES } from "../model/scenarios.ts";
import { createInitiative, getCaseView, runCase } from "../service/case-service.ts";
import type { AssumptionView, CaseResults, CaseView } from "../service/case-service.ts";
import { listInbox } from "../service/inbox-service.ts";
import { getPortfolio } from "../service/portfolio-service.ts";
import type { Portfolio } from "../service/portfolio-service.ts";
import { listInitiatives } from "../storage/initiatives.ts";
import { registerBriefTools } from "./brief-tools.ts";
import { registerGoalTools } from "./goal-tools.ts";
import { registerCompanyTools } from "./company-tools.ts";
import { registerJourneyTools } from "./journey-tools.ts";
import { registerLeverTools } from "./lever-tools.ts";
import { registerSizingTools } from "./sizing-tools.ts";
import { PROPOSE_NOTE, propose } from "./proposals.ts";
import { respond } from "./respond.ts";

// The MCP server (F12): tools the PM's own Claude calls, following our skill
// (skill/SKILL.md). Three kinds of tools:
// - read: the company's products and features, the case, the template, the inbox;
// - compute: run_case, whose numbers come from the model (core principle 1);
// - propose: values, evidence and insights, which land in the inbox.
// There is deliberately NO tool that accepts a suggestion: only a person in
// the web app can do that (core principle 3). A test checks this.

const caseIdField: z.ZodString = z.string().describe("The case id, from list_cases");
const assumptionKeyField: z.ZodType<AssumptionKey> = z.enum(RETENTION_ASSUMPTION_KEYS).describe("Which assumption, from get_template");
const confidenceField: z.ZodType<Confidence> = z.enum(["low", "medium", "high"]);
const evidenceTypeField: z.ZodType<EvidenceType> = z.enum([
  "guess",
  "benchmark",
  "expert",
  "market-research",
  "interviews",
  "customer-behavior",
  "historical-data",
]);
// The kinds that show as cards in value ideation (PRD 05, 2026-11-20):
// competitor = an analogue; cfo-question and challenge = a challenge; risk.
// "initiative-type" is no longer proposed: it shows nowhere.
const insightCategoryField: z.ZodType<InsightCategory> = z
  .enum(["competitor", "risk", "cfo-question", "challenge"])
  .describe("competitor: an analogue (who did something similar, what happened, how this company differs); cfo-question or challenge: what the CFO will ask; risk: what can go wrong, with a mitigation");
const decimalTextField: z.ZodString = z
  .string()
  .describe('A number written as text in the model\'s unit, with a dot for decimals: "0.015" for 1.5%, "120000" for R$ 120,000');

export function createMcpServer(database: DatabaseSync, today: () => IsoDate): McpServer {
  const server: McpServer = new McpServer({ name: `${APP_NAME} case server`, version: "0.1.0" });

  server.registerTool(
    "list_portfolio",
    {
      title: "List the company's products and features",
      description:
        "Lists the company, its products and the features proposed for each, with each feature's case id. Start here to find the case behind the feature the PM is talking about, then use get_case and run_case with that id.",
      annotations: { readOnlyHint: true },
    },
    function listPortfolioTool(): CallToolResult {
      return respond((): unknown => compactPortfolio(getPortfolio(database)));
    },
  );

  server.registerTool(
    "list_cases",
    {
      title: "List cases",
      description: "Lists the business cases (initiatives) stored on this machine.",
      annotations: { readOnlyHint: true },
    },
    function listCasesTool(): CallToolResult {
      return respond((): unknown => listInitiatives(database));
    },
  );

  server.registerTool(
    "start_case",
    {
      title: "Start a case",
      description:
        "Creates an empty case for the PM's question, with the retention template (the only one so far). Use only after the PM confirmed the question and the horizon, launch month and target payback month. It contains no assumptions: propose them next.",
      inputSchema: {
        id: z.string().regex(/^[a-z0-9-]+$/).describe("Short id in lowercase-with-dashes, e.g. pix-chatbot"),
        name: z.string().min(1),
        question: z.string().min(1).describe('The PM\'s question, e.g. "Is Pix through our chatbot a good idea, and how do I defend it?"'),
        horizonMonths: z.number().int().min(1).max(120),
        launchMonth: z.number().int().min(1),
        targetPaybackMonth: z.number().int().min(1),
      },
    },
    function startCaseTool(args: StartCaseArgs): CallToolResult {
      return respond((): unknown => {
        createInitiative(database, { ...args, template: "retention", createdOn: today() });
        return compactCase(getCaseView(database, args.id));
      });
    },
  );

  server.registerTool(
    "get_template",
    {
      title: "Get the retention template",
      description:
        "Lists every assumption the retention template needs (F19): its key, meaning, unit and whether it claims an effect of the initiative (those need a controlled test to be proven).",
      annotations: { readOnlyHint: true },
    },
    function getTemplateTool(): CallToolResult {
      return respond((): unknown => templateDescription());
    },
  );

  server.registerTool(
    "get_case",
    {
      title: "Get a case",
      description:
        "Returns a case: its question, settings, every accepted assumption (three scenario values, owner, confidence set vs suggested by evidence, flags, evidence) and the assumptions still missing.",
      inputSchema: { caseId: caseIdField },
      annotations: { readOnlyHint: true },
    },
    function getCaseTool(args: CaseIdArgs): CallToolResult {
      return respond((): unknown => compactCase(getCaseView(database, args.caseId)));
    },
  );

  server.registerTool(
    "run_case",
    {
      title: "Run the model",
      description:
        "Runs the deterministic financial model on the case's ACCEPTED assumptions. Returns, per scenario, the payback month and a year-by-year summary, plus the break-even retention gain for the base scenario. Quote these numbers as they are; never compute or adjust numbers yourself.",
      inputSchema: { caseId: caseIdField },
      annotations: { readOnlyHint: true },
    },
    function runCaseTool(args: CaseIdArgs): CallToolResult {
      return respond((): unknown => resultsSummary(database, args.caseId));
    },
  );

  server.registerTool(
    "list_suggestions",
    {
      title: "List suggestions",
      description: "Lists the case's suggestions with their status (pending, accepted, rejected), so you don't propose the same thing twice.",
      inputSchema: { caseId: caseIdField, status: z.enum(["pending", "accepted", "rejected"]).optional() },
      annotations: { readOnlyHint: true },
    },
    function listSuggestionsTool(args: ListSuggestionsArgs): CallToolResult {
      return respond((): unknown => listInbox(database, args.caseId, args.status ?? null));
    },
  );

  server.registerTool(
    "propose_assumption_values",
    {
      title: "Propose values for an assumption",
      description: `Proposes pessimistic, base and optimistic values for one of the FEATURE's own assumptions (adoption, retention gain, AI cost, squad cost...), with the customer and need it depends on (F7), why, and the source and date of the data. It appears as a benchmark-range card in the value ideation step (call get_journey first). The product's business numbers (active customers, retention and its trend, balances, yield, card spend, interchange, tax rate) come from the lever map and are refused here: propose a range for them with propose_lever_range. ${PROPOSE_NOTE}`,
      inputSchema: {
        caseId: caseIdField,
        key: assumptionKeyField,
        customer: z.string().min(1).describe("Which customer this is about"),
        need: z.string().min(1).describe("Which need or behavior the value depends on"),
        pessimistic: decimalTextField,
        base: decimalTextField,
        optimistic: decimalTextField,
        confidence: confidenceField.describe("Your honest confidence; the PM decides the final level"),
        rationale: z.string().min(1).describe("So what for the case: why these values apply to this company and its customers"),
        source: z.string().min(1).describe("The study or data the values come from, e.g. 'Central Bank, Pix statistics'"),
        date: z.string().min(1).describe("When the data is from, as the source states it, e.g. '2025' or 'Q3 2026'"),
      },
    },
    function proposeValuesTool(args: ProposeValuesArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, args.caseId, today(), {
          kind: "assumption-values",
          key: args.key,
          customer: args.customer,
          need: args.need,
          values: { pessimistic: args.pessimistic, base: args.base, optimistic: args.optimistic },
          confidence: args.confidence,
          rationale: args.rationale,
          source: args.source,
          date: args.date,
        }),
      );
    },
  );

  server.registerTool(
    "propose_evidence",
    {
      title: "Propose evidence for an assumption",
      description: `Proposes one piece of evidence for an assumption, e.g. a finding from a survey the company contracted, with its page (F22). ${PROPOSE_NOTE}`,
      inputSchema: {
        caseId: caseIdField,
        key: assumptionKeyField,
        type: evidenceTypeField,
        description: z.string().min(1).describe("What it shows, in one sentence"),
        reference: z.string().min(1).describe('Where to find it: document and page, or link. For a file attached to the brief, its title and page, e.g. "Survey, p. 14"'),
      },
    },
    function proposeEvidenceTool(args: ProposeEvidenceArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, args.caseId, today(), {
          kind: "evidence",
          key: args.key,
          type: args.type,
          description: args.description,
          reference: args.reference,
        }),
      );
    },
  );

  server.registerTool(
    "propose_insight",
    {
      title: "Propose an item for the case",
      description: `Proposes an analyst card for the value ideation step (call get_journey first): an analogue (category competitor: who did something similar and what happened, with sources; say how this company differs), a challenge (cfo-question or challenge), or a risk (with a mitigation). The title is the finding; the detail says what it means for this case. Facts need sources; never invent one. ${PROPOSE_NOTE}`,
      inputSchema: {
        caseId: caseIdField,
        category: insightCategoryField,
        title: z.string().min(1),
        detail: z.string().min(1),
        sources: z.array(z.string()).describe("Links or document references; empty only for reasoning, not facts"),
      },
    },
    function proposeInsightTool(args: ProposeInsightArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, args.caseId, today(), {
          kind: "insight",
          category: args.category,
          title: args.title,
          detail: args.detail,
          sources: args.sources,
        }),
      );
    },
  );

  // PRD 03: the brief and its files.
  registerBriefTools(server, database, today);
  // PRD 04: the lever map.
  registerLeverTools(server, database, today);
  registerSizingTools(server, database, today);
  // PRD 05: where the feature is on its journey, and which tools fit.
  registerJourneyTools(server, database);
  registerGoalTools(server, database, today);
  registerCompanyTools(server, database);

  return server;
}

interface PortfolioFeature {
  id: string;
  name: string;
  caseId: string;
  // Where it is between its brief and the CFO's approval (PRD 01, R16).
  step: string;
}

interface PortfolioProduct {
  id: string;
  name: string;
  kind: string;
  features: PortfolioFeature[];
}

// What Claude needs to find a case: names and ids, no audit fields.
function compactPortfolio(portfolio: Portfolio): unknown {
  const products: PortfolioProduct[] = [];
  for (const summary of portfolio.products) {
    const features: PortfolioFeature[] = [];
    for (const item of summary.features) {
      features.push({ id: item.feature.id, name: item.feature.name, caseId: item.feature.initiativeId, step: item.status.step });
    }
    products.push({ id: summary.product.id, name: summary.product.name, kind: summary.product.kind, features: features });
  }
  return {
    // `?.` reads `name` only if there is a company; `??` replaces the
    // undefined it gives otherwise.
    company: portfolio.company?.name ?? "Not set up yet",
    products: products,
  };
}

interface CaseIdArgs {
  caseId: string;
}

interface StartCaseArgs {
  id: string;
  name: string;
  question: string;
  horizonMonths: number;
  launchMonth: number;
  targetPaybackMonth: number;
}

interface ListSuggestionsArgs {
  caseId: string;
  status?: SuggestionStatus | undefined;
}

interface ProposeValuesArgs {
  caseId: string;
  key: AssumptionKey;
  customer: string;
  need: string;
  pessimistic: string;
  base: string;
  optimistic: string;
  confidence: Confidence;
  rationale: string;
  source: string;
  date: string;
}

interface ProposeEvidenceArgs {
  caseId: string;
  key: AssumptionKey;
  type: EvidenceType;
  description: string;
  reference: string;
}

interface ProposeInsightArgs {
  caseId: string;
  category: InsightCategory;
  title: string;
  detail: string;
  sources: string[];
}

interface TemplateEntry {
  key: AssumptionKey;
  meaning: string;
  unit: string;
  measuresEffect: boolean;
}

function templateDescription(): TemplateEntry[] {
  const entries: TemplateEntry[] = [];
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    entries.push({
      key: key,
      meaning: en.assumption.label[key],
      unit: unitHint(RETENTION_TEMPLATE[key].unit),
      measuresEffect: RETENTION_TEMPLATE[key].measuresEffect,
    });
  }
  return entries;
}

function unitHint(unit: string): string {
  if (unit === "fraction") {
    return "fraction per month (0.015 = 1.5%)";
  }
  if (unit === "brl") {
    return "BRL";
  }
  return "count";
}

// The case without the full revision history, which Claude doesn't need and
// which would only use up its context.
function compactCase(view: CaseView): unknown {
  const assumptions: unknown[] = [];
  for (const item of view.assumptions) {
    assumptions.push(compactAssumption(item));
  }
  return { initiative: view.initiative, missing: view.missing, assumptions: assumptions };
}

function compactAssumption(item: AssumptionView): unknown {
  const assumption: Assumption = item.assumption;
  return {
    key: assumption.key,
    meaning: en.assumption.label[assumption.key],
    unit: unitHint(assumption.unit),
    values: assumption.current.values,
    confidence: assumption.current.confidence,
    suggestedConfidence: item.suggestedConfidence,
    flags: item.flags,
    owner: assumption.current.owner,
    source: assumption.current.source,
    customer: assumption.customer,
    need: assumption.need,
    evidence: assumption.evidence,
    earlierValues: assumption.history.length,
  };
}

function resultsSummary(database: DatabaseSync, caseId: string): unknown {
  const results: CaseResults = runCase(database, caseId);
  const scenarios: Record<string, unknown> = {};
  for (const name of SCENARIO_NAMES) {
    scenarios[name] = {
      paybackMonth: results.scenarios[name].paybackMonth,
      years: results.scenarios[name].years,
    };
  }
  return {
    note: "Computed by the deterministic model from accepted assumptions only. Amounts in BRL. Quote, don't recompute.",
    scenarios: scenarios,
    // The month the case must pay back by: the main goal's month for a
    // feature's case, or the case's own target (payback-target-service.ts).
    paybackTarget: results.paybackTarget,
    breakEvenForBaseScenario: results.breakEven,
  };
}
