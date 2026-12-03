import { z } from "zod";
import type {
  AssumptionKey,
  AssumptionSource,
  Confidence,
  EvidenceType,
  IsoDate,
  ScenarioValues,
} from "../domain/assumption.ts";
import type { ImplementationStep, IsoMonth, MetricCardName, MetricKey, ProductKind, UserRole } from "../domain/portfolio.ts";
import { IMPLEMENTATION_STEPS, METRIC_CARD_NAMES } from "../domain/portfolio.ts";
import { BRIEF_QUESTIONS } from "../domain/brief.ts";
import { isLeverId } from "../domain/levers.ts";
import type { LeverDirection, LeverId } from "../domain/levers.ts";
import type { BriefQuestion } from "../domain/brief.ts";
import type { Factor } from "../domain/sizing.ts";
import type {
  AssumptionValuesProposal,
  Comparability,
  CostProposal,
  DriverEvidenceProposal,
  EvidenceProposal,
  FactorProposal,
  FrameProposal,
  GapProposal,
  GoalProposal,
  RolloutProposal,
  SizingDraftProposal,
  DraftGoal,
  DraftCost,
  InsightCategory,
  LeverLinkProposal,
  LeverRangeProposal,
  InsightProposal,
  SuggestionPayload,
  SuggestionStatus,
} from "../domain/suggestion.ts";
import { isAssumptionKey } from "../ledger/retention-template.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import type { PnlLine, PnlMonth, RetentionCaseInputs } from "../model/retention-case.ts";
import { PNL_LINES } from "../model/retention-case.ts";
import type { ScenarioName } from "../model/scenarios.ts";

// zod schemas for every piece of data that comes from outside the program:
// API request bodies, MCP tool arguments, SQLite rows and stored JSON.
// Each one is annotated with the domain type it produces, so the checker
// fails if a schema and its type drift apart.

function isDecimalText(text: string): boolean {
  try {
    decimalFromString(text);
    return true;
  } catch (error: unknown) {
    return false;
  }
}

// Money and rates travel as text ("1234.56"), never as JSON numbers, which
// are floats (core principle 5).
export const decimalTextSchema: z.ZodType<Decimal, string> = z
  .string()
  .refine(isDecimalText, { message: "Expected a number written as text, like \"1234.56\"" })
  .transform((text: string): Decimal => decimalFromString(text));

export const isoDateSchema: z.ZodType<IsoDate> = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a date as YYYY-MM-DD");

export const isoMonthSchema: z.ZodType<IsoMonth> = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected a month as YYYY-MM");

export const productKindSchema: z.ZodType<ProductKind> = z.enum(["existing", "hypothetical"]);

export const userRoleSchema: z.ZodType<UserRole> = z.enum(["pm", "head-of-product", "finance"]);

// Built from the list itself, so the two can never disagree.
export const implementationStepSchema: z.ZodType<ImplementationStep> = z.enum(IMPLEMENTATION_STEPS);

export const briefQuestionSchema: z.ZodType<BriefQuestion> = z.enum(BRIEF_QUESTIONS);

export const metricCardNameSchema: z.ZodType<MetricCardName> = z.enum(METRIC_CARD_NAMES);

export const leverIdSchema: z.ZodType<LeverId> = z.custom<LeverId>(
  (value: unknown): boolean => typeof value === "string" && isLeverId(value),
  "Unknown lever",
);

export const metricKeySchema: z.ZodType<MetricKey> = z.enum([
  "activeUsers",
  "newUsers",
  "churnedUsers",
  "revenue",
  "costToServe",
  "acquisitionSpend",
  "nps",
  "averageBalance",
  "yieldKept",
  "cardSpend",
  "interchangeRate",
]);

export const confidenceSchema: z.ZodType<Confidence> = z.enum(["low", "medium", "high"]);

export const evidenceTypeSchema: z.ZodType<EvidenceType> = z.enum([
  "guess",
  "benchmark",
  "expert",
  "market-research",
  "interviews",
  "customer-behavior",
  "historical-data",
]);

// "lever map" is left out on purpose: a lever's value is read, never stored
// as a case's revision (PRD 05, 2026-11-20).
export const assumptionSourceSchema: z.ZodType<AssumptionSource> = z.enum(["manual", "AI suggestion", "import", "ideation"]);

export const scenarioNameSchema: z.ZodType<ScenarioName> = z.enum(["pessimistic", "base", "optimistic"]);

export const assumptionKeySchema: z.ZodType<AssumptionKey> = z.custom<AssumptionKey>(
  (value: unknown): boolean => typeof value === "string" && isAssumptionKey(value),
  { message: "Unknown assumption" },
);

export const scenarioValuesSchema: z.ZodType<ScenarioValues> = z.object({
  pessimistic: decimalTextSchema,
  base: decimalTextSchema,
  optimistic: decimalTextSchema,
});

// A required piece of text that can't be just spaces, e.g. an owner's name.
export const requiredTextSchema: z.ZodType<string> = z.string().trim().min(1, "Required");

export const insightCategorySchema: z.ZodType<InsightCategory> = z.enum([
  "competitor",
  "risk",
  "cfo-question",
  "initiative-type",
  "challenge",
]);

export const suggestionStatusSchema: z.ZodType<SuggestionStatus> = z.enum(["pending", "accepted", "rejected"]);

const assumptionValuesProposalSchema: z.ZodType<AssumptionValuesProposal> = z.object({
  kind: z.literal("assumption-values"),
  key: assumptionKeySchema,
  customer: requiredTextSchema,
  need: requiredTextSchema,
  values: scenarioValuesSchema,
  confidence: confidenceSchema,
  rationale: requiredTextSchema,
  // Missing on rows stored before 2026-11-20; new proposals need both (the
  // MCP tool requires them).
  source: z.string().default(""),
  date: z.string().default(""),
});

const evidenceProposalSchema: z.ZodType<EvidenceProposal> = z.object({
  kind: z.literal("evidence"),
  key: assumptionKeySchema,
  type: evidenceTypeSchema,
  description: requiredTextSchema,
  reference: requiredTextSchema,
});

const insightProposalSchema: z.ZodType<InsightProposal> = z.object({
  kind: z.literal("insight"),
  category: insightCategorySchema,
  title: requiredTextSchema,
  detail: requiredTextSchema,
  sources: z.array(z.string()),
});

const gapProposalSchema: z.ZodType<GapProposal> = z.object({
  kind: z.literal("gap"),
  title: requiredTextSchema,
  why: requiredTextSchema,
  assumption: assumptionKeySchema.nullable(),
  screenRequest: z.object({ step: requiredTextSchema, assumption: assumptionKeySchema }).nullable(),
});

const leverRangeProposalSchema: z.ZodType<LeverRangeProposal, unknown> = z.object({
  kind: z.literal("lever-range"),
  lever: leverIdSchema,
  low: decimalTextSchema,
  high: decimalTextSchema,
  source: requiredTextSchema,
  date: requiredTextSchema,
  why: requiredTextSchema,
});

export const leverDirectionSchema: z.ZodType<LeverDirection> = z.enum(["up", "down"]);

const leverLinkProposalSchema: z.ZodType<LeverLinkProposal> = z.object({
  kind: z.literal("lever-link"),
  lever: leverIdSchema,
  direction: leverDirectionSchema,
  why: requiredTextSchema,
});

const sizingFactorSchema: z.ZodType<Factor> = z.object({
  id: requiredTextSchema,
  name: requiredTextSchema,
  unit: z.enum(["share", "count", "brl", "rate", "customers"]),
  why: z.string(),
});

const factorProposalSchema: z.ZodType<FactorProposal, unknown> = z.object({
  factorId: requiredTextSchema,
  values: scenarioValuesSchema,
  why: z.string().default(""),
});

const comparabilitySchema: z.ZodType<Comparability> = z.enum(["same", "similar", "different"]);

const driverEvidenceProposalSchema: z.ZodType<DriverEvidenceProposal, unknown> = z.object({
  kind: z.literal("driver-evidence"),
  lever: leverIdSchema,
  evidenceKind: z.enum(["study", "analogue", "own-data"]),
  title: requiredTextSchema,
  finding: requiredTextSchema,
  strength: z.enum(["controlled-test", "before-after", "observational", "survey", "expert"]),
  country: comparabilitySchema,
  customers: comparabilitySchema,
  product: comparabilitySchema,
  onDriverScale: requiredTextSchema,
  quote: z.string().default(""),
  sources: z.array(z.string()),
  date: requiredTextSchema,
});

const frameProposalSchema: z.ZodType<FrameProposal> = z.object({
  kind: z.literal("sizing-frame"),
  lever: leverIdSchema,
  factors: z.array(sizingFactorSchema),
  why: requiredTextSchema,
});

const goalProposalSchema: z.ZodType<GoalProposal, unknown> = z.object({
  kind: z.literal("sizing-goal"),
  lever: leverIdSchema,
  factors: z.array(factorProposalSchema),
  settleMonths: z.number().int().min(0).nullable(),
  cites: z.array(z.number().int()),
  confidence: confidenceSchema,
  rationale: requiredTextSchema,
});

const costProposalSchema: z.ZodType<CostProposal, unknown> = z.object({
  kind: z.literal("sizing-cost"),
  name: requiredTextSchema,
  costKind: z.enum(["per-customer", "monthly", "one-off"]),
  factors: z.array(sizingFactorSchema),
  values: z.array(factorProposalSchema),
  month: z.number().int().min(1).nullable(),
  endMonth: z.number().int().min(1).nullable().default(null),
  confidence: confidenceSchema,
  rationale: requiredTextSchema,
  sources: z.array(z.string()),
});

const rolloutProposalSchema: z.ZodType<RolloutProposal> = z.object({
  kind: z.literal("sizing-rollout"),
  launchMonth: z.number().int().min(1),
  adoptionMonths: z.number().int().min(0),
  rationale: requiredTextSchema,
  sources: z.array(z.string()),
});

const draftGoalSchema: z.ZodType<DraftGoal, unknown> = z.object({
  lever: leverIdSchema,
  factors: z.array(sizingFactorSchema).nullable(),
  values: z.array(factorProposalSchema),
  settleMonths: z.number().int().min(0),
  cites: z.array(z.number().int()),
  target: z.object({ value: decimalTextSchema, byMonth: z.number().int().min(1) }).nullable().default(null),
});

const draftCostSchema: z.ZodType<DraftCost, unknown> = z.object({
  name: requiredTextSchema,
  costKind: z.enum(["per-customer", "monthly", "one-off"]),
  factors: z.array(sizingFactorSchema),
  values: z.array(factorProposalSchema),
  month: z.number().int().min(1).nullable(),
  endMonth: z.number().int().min(1).nullable().default(null),
});

const sizingDraftProposalSchema: z.ZodType<SizingDraftProposal, unknown> = z.object({
  kind: z.literal("sizing-draft"),
  rollout: z.object({ launchMonth: z.number().int().min(1), adoptionMonths: z.number().int().min(0) }).nullable(),
  goals: z.array(draftGoalSchema),
  costs: z.array(draftCostSchema),
  confidence: confidenceSchema,
  rationale: requiredTextSchema,
  sources: z.array(z.string()),
});

export const suggestionPayloadSchema: z.ZodType<SuggestionPayload> = z.union([
  assumptionValuesProposalSchema,
  evidenceProposalSchema,
  insightProposalSchema,
  gapProposalSchema,
  leverRangeProposalSchema,
  leverLinkProposalSchema,
  driverEvidenceProposalSchema,
  frameProposalSchema,
  goalProposalSchema,
  costProposalSchema,
  rolloutProposalSchema,
  sizingDraftProposalSchema,
]);

export const pnlLineSchema: z.ZodType<PnlLine> = z.custom<PnlLine>(
  (value: unknown): boolean => typeof value === "string" && PNL_LINES.some((line: PnlLine): boolean => line === value),
  { message: "Unknown P&L line" },
);

// Written out field by field on purpose: a frozen version's inputs must read
// back exactly as stored, and a missing field should fail loudly.
export const caseInputsSchema: z.ZodType<RetentionCaseInputs> = z.object({
  horizonMonths: z.number().int(),
  launchMonth: z.number().int(),
  activeCustomersAtStart: decimalTextSchema,
  baselineMonthlyRetention: decimalTextSchema,
  baselineRetentionTrendPerMonth: decimalTextSchema,
  chatbotUserShare: decimalTextSchema,
  chatbotPixAdoption: decimalTextSchema,
  retentionGainAmongFeatureUsers: decimalTextSchema,
  averageBalancePerCustomer: decimalTextSchema,
  monthlyYieldKeptOnBalances: decimalTextSchema,
  monthlyCardSpendPerCustomer: decimalTextSchema,
  interchangeRate: decimalTextSchema,
  pixConversationsPerFeatureUserPerMonth: decimalTextSchema,
  aiCostPerConversation: decimalTextSchema,
  pixValuePerFeatureUserPerMonth: decimalTextSchema,
  fraudAndErrorLossRate: decimalTextSchema,
  squadMonthlyCost: decimalTextSchema,
  payrollChargeRate: decimalTextSchema,
  revenueTaxRate: decimalTextSchema,
  oneOffSecurityCost: decimalTextSchema,
});

export const pnlMonthSchema: z.ZodType<PnlMonth> = z.object({
  month: z.number().int(),
  customersWithout: decimalTextSchema,
  customersWith: decimalTextSchema,
  featureUsers: decimalTextSchema,
  incrementalCustomers: decimalTextSchema,
  floatIncome: decimalTextSchema,
  interchangeIncome: decimalTextSchema,
  grossRevenue: decimalTextSchema,
  revenueTaxes: decimalTextSchema,
  netRevenue: decimalTextSchema,
  squadCost: decimalTextSchema,
  aiCost: decimalTextSchema,
  fraudAndErrorLosses: decimalTextSchema,
  securityCost: decimalTextSchema,
  totalCosts: decimalTextSchema,
  netImpact: decimalTextSchema,
  cumulativeNetImpact: decimalTextSchema,
});
