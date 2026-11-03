import type { DatabaseSync, StatementResultingChanges } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type {
  Insight,
  InsightCategory,
  Suggestion,
  SuggestionPayload,
  SuggestionStatus,
} from "../domain/suggestion.ts";
import { insightCategorySchema, isoDateSchema, suggestionPayloadSchema, suggestionStatusSchema } from "../io/schemas.ts";

// The suggestion inbox (F21) and the insights accepted from it.

interface SuggestionRow {
  id: number;
  initiative_id: string;
  payload: string;
  proposed_by: string;
  created_on: string;
  status: SuggestionStatus;
  decided_by: string | null;
  decided_on: string | null;
}

const suggestionRowSchema: z.ZodType<SuggestionRow> = z.object({
  id: z.number().int(),
  initiative_id: z.string(),
  payload: z.string(),
  proposed_by: z.string(),
  created_on: isoDateSchema,
  status: suggestionStatusSchema,
  decided_by: z.string().nullable(),
  decided_on: isoDateSchema.nullable(),
});

function toSuggestion(row: SuggestionRow): Suggestion {
  // The payload is stored as JSON text; it goes through the same schema as
  // when it first arrived, so a damaged row fails loudly here.
  const payload: SuggestionPayload = suggestionPayloadSchema.parse(JSON.parse(row.payload));
  return {
    id: row.id,
    initiativeId: row.initiative_id,
    payload: payload,
    proposedBy: row.proposed_by,
    createdOn: row.created_on,
    status: row.status,
    decidedBy: row.decided_by,
    decidedOn: row.decided_on,
  };
}

export function insertSuggestion(
  database: DatabaseSync,
  initiativeId: string,
  payload: SuggestionPayload,
  proposedBy: string,
  createdOn: IsoDate,
): number {
  // Decimals inside the payload turn into text through their toJSON().
  const result: StatementResultingChanges = database
    .prepare(
      `INSERT INTO suggestions (initiative_id, payload, proposed_by, created_on, status)
       VALUES (?, ?, ?, ?, 'pending')`,
    )
    .run(initiativeId, JSON.stringify(payload), proposedBy, createdOn);
  return Number(result.lastInsertRowid);
}

export function readSuggestion(database: DatabaseSync, id: number): Suggestion | null {
  const row: unknown = database.prepare("SELECT * FROM suggestions WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  return toSuggestion(suggestionRowSchema.parse(row));
}

export function listSuggestions(
  database: DatabaseSync,
  initiativeId: string,
  status: SuggestionStatus | null,
): Suggestion[] {
  let rows: unknown[];
  if (status === null) {
    rows = database.prepare("SELECT * FROM suggestions WHERE initiative_id = ? ORDER BY id").all(initiativeId);
  } else {
    rows = database
      .prepare("SELECT * FROM suggestions WHERE initiative_id = ? AND status = ? ORDER BY id")
      .all(initiativeId, status);
  }
  return rows.map((row: unknown): Suggestion => toSuggestion(suggestionRowSchema.parse(row)));
}

// Only a pending suggestion can be decided, and only once. Returns false
// when it was already decided, so the caller can refuse a second decision.
export function decideSuggestion(
  database: DatabaseSync,
  id: number,
  status: "accepted" | "rejected",
  decidedBy: string,
  decidedOn: IsoDate,
): boolean {
  const result: StatementResultingChanges = database
    .prepare(
      `UPDATE suggestions SET status = ?, decided_by = ?, decided_on = ?
       WHERE id = ? AND status = 'pending'`,
    )
    .run(status, decidedBy, decidedOn, id);
  return Number(result.changes) === 1;
}

interface InsightRow {
  id: number;
  initiative_id: string;
  category: InsightCategory;
  title: string;
  detail: string;
  sources: string;
  owner: string;
  accepted_on: string;
}

const insightRowSchema: z.ZodType<InsightRow> = z.object({
  id: z.number().int(),
  initiative_id: z.string(),
  category: insightCategorySchema,
  title: z.string(),
  detail: z.string(),
  sources: z.string(),
  owner: z.string(),
  accepted_on: isoDateSchema,
});

function toInsight(row: InsightRow): Insight {
  return {
    id: row.id,
    initiativeId: row.initiative_id,
    category: row.category,
    title: row.title,
    detail: row.detail,
    sources: z.array(z.string()).parse(JSON.parse(row.sources)),
    owner: row.owner,
    acceptedOn: row.accepted_on,
  };
}

export function insertInsight(database: DatabaseSync, insight: Omit<Insight, "id">): number {
  const result: StatementResultingChanges = database
    .prepare(
      `INSERT INTO insights (initiative_id, category, title, detail, sources, owner, accepted_on)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      insight.initiativeId,
      insight.category,
      insight.title,
      insight.detail,
      JSON.stringify(insight.sources),
      insight.owner,
      insight.acceptedOn,
    );
  return Number(result.lastInsertRowid);
}

export function listInsights(database: DatabaseSync, initiativeId: string): Insight[] {
  const rows: unknown[] = database.prepare("SELECT * FROM insights WHERE initiative_id = ? ORDER BY id").all(initiativeId);
  return rows.map((row: unknown): Insight => toInsight(insightRowSchema.parse(row)));
}
