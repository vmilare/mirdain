import { z } from "zod";
import type { EvidenceType } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import type { SuggestionPayload, SuggestionStatus } from "../domain/suggestion.ts";
import {
  confidenceSchema,
  decimalTextSchema,
  evidenceTypeSchema,
  pnlLineSchema,
  requiredTextSchema,
  scenarioNameSchema,
  scenarioValuesSchema,
  suggestionPayloadSchema,
  suggestionStatusSchema,
} from "../io/schemas.ts";
import type { ActualEntry } from "../model/actuals.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import type { AssumptionChange } from "../service/case-service.ts";
import type { Decision } from "../service/inbox-service.ts";

// The shape of each request body the API accepts. A body that doesn't match
// is refused with a 400 before any service code runs.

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
  changedBy: string;
}

export const changeAssumptionSchema: z.ZodType<ChangeAssumptionRequest> = z.object({
  change: z.object({
    customer: requiredTextSchema,
    need: requiredTextSchema,
    values: scenarioValuesSchema,
    confidence: confidenceSchema,
    owner: requiredTextSchema,
    reason: requiredTextSchema,
    source: z.enum(["manual", "import"]),
  }),
  changedBy: requiredTextSchema,
});

export interface AddEvidenceRequest {
  type: EvidenceType;
  description: string;
  reference: string;
  addedBy: string;
}

export const addEvidenceSchema: z.ZodType<AddEvidenceRequest> = z.object({
  type: evidenceTypeSchema,
  description: requiredTextSchema,
  reference: requiredTextSchema,
  addedBy: requiredTextSchema,
});

export interface ProposeRequest {
  payload: SuggestionPayload;
  proposedBy: string;
}

export const proposeSchema: z.ZodType<ProposeRequest> = z.object({
  payload: suggestionPayloadSchema,
  proposedBy: requiredTextSchema,
});

export const decisionSchema: z.ZodType<Decision> = z.object({
  owner: requiredTextSchema,
  decidedBy: requiredTextSchema,
});

export interface RejectRequest {
  decidedBy: string;
}

export const rejectSchema: z.ZodType<RejectRequest> = z.object({ decidedBy: requiredTextSchema });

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
  recordedBy: string;
}

export const recordActualsSchema: z.ZodType<RecordActualsRequest> = z.object({
  entries: z.array(z.object({ month: z.number().int().min(1), line: pnlLineSchema, value: decimalTextSchema })),
  recordedBy: requiredTextSchema,
});

// "?status=pending" in a URL; anything else means "all".
export const statusQuerySchema: z.ZodType<SuggestionStatus | null> = suggestionStatusSchema.nullable().catch(null);

// A number in a URL path, e.g. /api/suggestions/12/accept.
export const idParamSchema: z.ZodType<number, string> = z.string().regex(/^\d+$/, "Expected a number").transform(Number);
