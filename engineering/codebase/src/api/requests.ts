import type { LineProposal } from "../domain/pnl-lines.ts";
import type { LandingChoice } from "../service/feature-landing-service.ts";
import { PRODUCT_LINES } from "../model/company/statements.ts";
import { z } from "zod";
import type { LaunchPlanEntry } from "../domain/launch-plan.ts";
import type { Confidence, EvidenceType, ScenarioValues } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import { isLeverId } from "../domain/levers.ts";
import type { LeverDirection, LeverId } from "../domain/levers.ts";
import type { CostKind, Factor, Frame, SizingTarget } from "../domain/sizing.ts";
import type { Decimal } from "../model/decimal.ts";
import type { ImplementationStep, MetricCardName, ProductDetails, ProductKind, UserRole } from "../domain/portfolio.ts";
import type { SuggestionPayload, SuggestionStatus } from "../domain/suggestion.ts";
import {
  confidenceSchema,
  decimalTextSchema,
  evidenceTypeSchema,
  implementationStepSchema,
  leverDirectionSchema,
  leverIdSchema,
  metricCardNameSchema,
  pnlLineSchema,
  requiredTextSchema,
  scenarioNameSchema,
  scenarioValuesSchema,
  suggestionPayloadSchema,
  suggestionStatusSchema,
  userRoleSchema,
} from "../io/schemas.ts";
import type { ActualEntry } from "../model/actuals.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import type { AssumptionChange } from "../service/case-service.ts";
import type { NewFeature } from "../service/portfolio-service.ts";
import type { DraftOverride } from "../service/sizing-service.ts";
import type { MoveDirection, NewUpload } from "../service/attachment-service.ts";
import type { AppliedFinding } from "../service/missing-service.ts";
import type { ValuationChange } from "../service/valuation-service.ts";

// The shape of each request body the API accepts. A body that doesn't match
// is refused with a 400 before any service code runs.
//
// No body carries a person's name: who made a change comes from the
// signed-in user (signed-in.ts), never from what the browser says.

export type NewInitiativeRequest = Omit<Initiative, "template" | "createdOn">;

export const newInitiativeSchema: z.ZodType<NewInitiativeRequest> = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "Use lowercase letters, digits and dashes"),
  name: requiredTextSchema,
  question: requiredTextSchema,
  horizonMonths: z.number().int().min(1).max(120),
  launchMonth: z.number().int().min(1),
  targetPaybackMonth: z.number().int().min(1),
});

export interface ChangeAssumptionRequest {
  change: AssumptionChange;
}

export const changeAssumptionSchema: z.ZodType<ChangeAssumptionRequest> = z.object({
  change: z.object({
    customer: requiredTextSchema,
    need: requiredTextSchema,
    values: scenarioValuesSchema,
    confidence: confidenceSchema,
    owner: requiredTextSchema,
    reason: requiredTextSchema,
    source: z.enum(["manual", "import", "ideation"]),
  }),
});

export interface AddEvidenceRequest {
  type: EvidenceType;
  description: string;
  reference: string;
}

export const addEvidenceSchema: z.ZodType<AddEvidenceRequest> = z.object({
  type: evidenceTypeSchema,
  description: requiredTextSchema,
  reference: requiredTextSchema,
});

export interface ProposeRequest {
  payload: SuggestionPayload;
}

export const proposeSchema: z.ZodType<ProposeRequest> = z.object({
  payload: suggestionPayloadSchema,
});

// Accepting needs an owner: the person who will answer for the value. They
// may not have a login (the data team, a partner), so it stays free text.
export interface AcceptRequest {
  owner: string;
}

export const acceptSchema: z.ZodType<AcceptRequest> = z.object({ owner: requiredTextSchema });

// PRD 05, R4: adopting a benchmark with the PM's own values.
export interface AdaptRequest {
  owner: string;
  values: ScenarioValues;
}

export const adaptSchema: z.ZodType<AdaptRequest, unknown> = z.object({ owner: requiredTextSchema, values: scenarioValuesSchema });

export interface FreezeRequest {
  label: string;
  scenario: ScenarioName;
}

export const freezeSchema: z.ZodType<FreezeRequest> = z.object({
  label: requiredTextSchema,
  scenario: scenarioNameSchema,
});

export interface RecordActualsRequest {
  entries: ActualEntry[];
}

export const recordActualsSchema: z.ZodType<RecordActualsRequest> = z.object({
  entries: z.array(z.object({ month: z.number().int().min(1), line: pnlLineSchema, value: decimalTextSchema })),
});

export interface NewUserRequest {
  name: string;
  role: UserRole;
}

export const newUserSchema: z.ZodType<NewUserRequest> = z.object({
  name: requiredTextSchema,
  role: userRoleSchema,
});

// A new product, or a product's new name and description.
export const productDetailsSchema: z.ZodType<ProductDetails> = z.object({
  name: requiredTextSchema,
  description: z.string(),
});

// A new product (founder, 2026-12-04): sold today, or not yet (PRD 08).
export interface NewProductRequest extends ProductDetails {
  kind: ProductKind;
}

export const newProductSchema: z.ZodType<NewProductRequest, unknown> = z.object({
  name: requiredTextSchema,
  description: z.string(),
  kind: z.enum(["existing", "hypothetical"]).default("existing"),
});

// A feature moves forward one step at a time; it goes back only by
// reopening a step, with a reason (decision log, 2026-11-20).
export interface MoveRequest {
  direction: "next";
}

export const moveSchema: z.ZodType<MoveRequest> = z.object({ direction: z.literal("next") });

export interface ReopenRequest {
  step: ImplementationStep;
  reason: string;
}

// The length limit is checked by the service, which knows it.
export const reopenSchema: z.ZodType<ReopenRequest> = z.object({ step: implementationStepSchema, reason: z.string() });

// PRD 03: one answer of a brief. Empty text clears it; the length limit is
// checked by the service, which knows it.
export interface SaveAnswerRequest {
  text: string;
}

export const saveAnswerSchema: z.ZodType<SaveAnswerRequest> = z.object({ text: z.string() });

// What the feature aims to improve (decision log, 2026-11-30), most
// important first. The service checks the count and repeats.
export interface SaveTargetsRequest {
  metrics: MetricCardName[];
}

export const saveTargetsSchema: z.ZodType<SaveTargetsRequest> = z.object({ metrics: z.array(metricCardNameSchema) });

// PRD 05, R9: the company's valuation settings, decimals as text. The
// service checks the ranges and that a source is given.
export const valuationSchema: z.ZodType<ValuationChange, unknown> = z.object({
  annualDiscountRate: decimalTextSchema,
  evSalesMultiple: decimalTextSchema,
  source: z.string(),
});

// PRD 03, R7: closing a gap. "Apply" changes the gap's assumption with what
// was found; "note" closes it in words. The service checks the texts aren't
// empty, so its message can say which.
export const applyGapSchema: z.ZodType<AppliedFinding> = z.object({
  values: scenarioValuesSchema,
  confidence: confidenceSchema,
  owner: requiredTextSchema,
  finding: z.string(),
  evidenceType: evidenceTypeSchema,
  source: z.string(),
});

export interface NoteGapRequest {
  finding: string;
  source: string;
}

export const noteGapSchema: z.ZodType<NoteGapRequest> = z.object({ finding: z.string(), source: z.string() });

// A value driver the PM adds (decision log, 2026-11-30): a key metric, which
// way the feature moves it, and why.
export interface AddDriverRequest {
  lever: LeverId;
  direction: LeverDirection;
  why: string;
}

export const addDriverSchema: z.ZodType<AddDriverRequest> = z.object({ lever: leverIdSchema, direction: leverDirectionSchema, why: z.string() });

// The PM's own range for a key metric (founder, 2026-12-02), in the model's
// units ("0.985" for 98.5%), with where it comes from.
export interface SetRangeRequest {
  low: Decimal;
  high: Decimal;
  why: string;
}

export const setRangeSchema: z.ZodType<SetRangeRequest, unknown> = z.object({ low: decimalTextSchema, high: decimalTextSchema, why: z.string() });

// A risk the PM adds to the brief (decision log, 2026-11-30). Both texts are
// required; the service says so, with its own message.
export interface AddRiskRequest {
  title: string;
  why: string;
}

export const addRiskSchema: z.ZodType<AddRiskRequest> = z.object({ title: z.string(), why: z.string() });

// PRD 03, R4: an upload's raw body is the file, so what it is travels in
// the query string: ?kind=screen&fileName=draft.png&title=...
export const uploadQuerySchema: z.ZodType<NewUpload> = z.object({
  kind: z.enum(["screen", "research"]),
  fileName: requiredTextSchema,
  title: z.string(),
});

export interface RetitleRequest {
  title: string;
}

export const retitleSchema: z.ZodType<RetitleRequest> = z.object({ title: z.string() });

export interface MoveAttachmentRequest {
  direction: MoveDirection;
}

export const moveAttachmentSchema: z.ZodType<MoveAttachmentRequest> = z.object({ direction: z.enum(["up", "down"]) });


export const newFeatureSchema: z.ZodType<NewFeature> = z.object({
  name: requiredTextSchema,
  description: z.string(),
  question: requiredTextSchema,
});

// "?status=pending" in a URL; anything else means "all".
export const statusQuerySchema: z.ZodType<SuggestionStatus | null> = suggestionStatusSchema.nullable().catch(null);

// The value drivers' time frame, e.g. ?months=12; 36 when it's left out. The
// service refuses any other number than 6, 12, 24 or 36.
export const monthsQuerySchema: z.ZodType<number> = z
  .string()
  .regex(/^\d+$/, "Expected a number of months")
  .transform(Number)
  .optional()
  .transform((months: number | undefined): number => months ?? 36);

// A number in a URL path, e.g. /api/suggestions/12/accept.
export const idParamSchema: z.ZodType<number, string> = z.string().regex(/^\d+$/, "Expected a number").transform(Number);

// ---- Value sizing, goals with evidence (PRD 05, section R) ----

export interface RolloutRequest {
  launchMonth: number;
  adoptionMonths: number;
  reason: string;
}

export const rolloutSchema: z.ZodType<RolloutRequest> = z.object({
  launchMonth: z.number().int(),
  adoptionMonths: z.number().int(),
  reason: z.string(),
});

const factorRequestSchema: z.ZodType<Factor> = z.object({
  id: z.string(),
  name: z.string(),
  unit: z.enum(["share", "count", "brl", "rate", "customers"]),
  why: z.string(),
});

export interface GoalRequest {
  // null: back to the default frame.
  frame: Frame | null;
  settleMonths: number | null;
  reason: string;
}

export const goalSchema: z.ZodType<GoalRequest> = z.object({
  frame: z.object({ factors: z.array(factorRequestSchema) }).nullable(),
  settleMonths: z.number().int().nullable(),
  reason: z.string(),
});

export interface BandReasonRequest {
  reason: string;
}

export const bandReasonSchema: z.ZodType<BandReasonRequest> = z.object({ reason: z.string() });

export interface CostRequest {
  name: string;
  kind: CostKind;
  frame: Frame;
  month: number | null;
  endMonth: number | null;
  reason: string;
}

export const costSchema: z.ZodType<CostRequest, unknown> = z.object({
  name: z.string(),
  kind: z.enum(["per-customer", "monthly", "one-off"]),
  frame: z.object({ factors: z.array(factorRequestSchema) }),
  month: z.number().int().nullable(),
  endMonth: z.number().int().nullable().default(null),
  reason: z.string(),
});

export interface RemoveCostRequest {
  reason: string;
}

export const removeCostSchema: z.ZodType<RemoveCostRequest> = z.object({ reason: z.string() });

export interface FactorValuesRequest {
  values: ScenarioValues;
  confidence: Confidence;
  reason: string;
  cites: number[];
}

export const factorValuesSchema: z.ZodType<FactorValuesRequest, unknown> = z.object({
  values: scenarioValuesSchema,
  confidence: confidenceSchema,
  reason: z.string(),
  cites: z.array(z.number().int()),
});

// "driver:monthlyRetention" or "cost:squad", as the URL carries it.
export const sizingTargetSchema: z.ZodType<SizingTarget> = z.string().transform((text: string, context: z.RefinementCtx): SizingTarget => {
  if (text.startsWith("driver:")) {
    const lever: string = text.slice("driver:".length);
    if (isLeverId(lever)) {
      return { kind: "driver", lever: lever };
    }
  }
  if (text.startsWith("cost:") && text.length > "cost:".length) {
    return { kind: "cost", id: text.slice("cost:".length) };
  }
  context.addIssue({ code: "custom", message: "Expected driver:<metric> or cost:<id>" });
  return z.NEVER;
});

// Keeping the analyst's draft with the values the PM typed over it.
export interface KeepDraftRequest {
  owner: string;
  overrides: DraftOverride[];
  // The draft's costs the PM left out, by position.
  skippedCosts: number[];
}

// In a body, a target is an object ({ kind: "driver", lever } or
// { kind: "cost", id }), not the "driver:<metric>" text of a URL.
const sizingTargetObjectSchema: z.ZodType<SizingTarget> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("driver"), lever: leverIdSchema }),
  z.object({ kind: z.literal("cost"), id: z.string().min(1) }),
]);

export const keepDraftSchema: z.ZodType<KeepDraftRequest, unknown> = z.object({
  owner: requiredTextSchema,
  overrides: z.array(z.object({ target: sizingTargetObjectSchema, factorId: z.string(), values: scenarioValuesSchema })),
  skippedCosts: z.array(z.number().int().min(0)).default([]),
});

// The target the PM sets for one driver (founder, 2026-12-02).
export interface TargetRequest {
  value: Decimal;
  byMonth: number;
}

export const targetSchema: z.ZodType<TargetRequest, unknown> = z.object({ value: decimalTextSchema, byMonth: z.number().int() });

// Asking the analyst (founder, 2026-12-02): null runs the first pass again.
export interface AskAnalystRequest {
  question: string | null;
}

export const askAnalystSchema: z.ZodType<AskAnalystRequest> = z.object({
  question: z.string().trim().min(1, "Ask something").max(2000).nullable(),
});


// Company setup's goals (founder, 2026-12-04): the Head of Product's text,
// and a PM's review of a feature that works against a goal.
export interface GoalTextRequest {
  text: string;
}

export const goalTextSchema: z.ZodType<GoalTextRequest> = z.object({
  text: z.string().min(1).max(4000),
});

// A product's own P&L line (founder, 2026-12-04): the product team's
// proposal, and Finance's note when it declines.
export const lineProposalSchema: z.ZodType<LineProposal> = z.object({
  name: z.string().trim().min(2).max(60),
  category: z.enum(PRODUCT_LINES),
  reason: z.string().trim().min(1).max(1000),
});

// One value of a new product's launch plan (PRD 08, R2).
export const launchPlanEntrySchema: z.ZodType<LaunchPlanEntry> = z.object({
  value: decimalTextSchema,
  source: z.string().trim().min(3).max(500),
  confidence: confidenceSchema,
});

// Where a feature's money lands (founder, 2026-12-04, "4B").
export const landingSchema: z.ZodType<LandingChoice> = z.object({
  revenueLineId: z.string().nullable(),
  costCategory: z.enum(PRODUCT_LINES),
  costLineId: z.string().nullable(),
});

export interface DeclineLineRequest {
  note: string;
}

export const declineLineSchema: z.ZodType<DeclineLineRequest> = z.object({
  note: z.string().trim().min(1).max(1000),
});
