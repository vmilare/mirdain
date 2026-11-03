import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type {
  Assumption,
  AssumptionKey,
  AssumptionRevision,
  AssumptionSource,
  Confidence,
  Evidence,
  EvidenceType,
} from "../domain/assumption.ts";
import {
  assumptionKeySchema,
  assumptionSourceSchema,
  confidenceSchema,
  decimalTextSchema,
  evidenceTypeSchema,
  isoDateSchema,
} from "../io/schemas.ts";
import { RETENTION_ASSUMPTION_KEYS, RETENTION_TEMPLATE } from "../ledger/retention-template.ts";
import type { Decimal } from "../model/decimal.ts";

// Assumptions are stored as a list of revisions per key. Changing a value
// adds a row; nothing is ever updated or deleted (core principle 2). The
// newest row is the current value, the older ones are its history.

interface RevisionRow {
  key: AssumptionKey;
  customer: string;
  need: string;
  pessimistic: Decimal;
  base: Decimal;
  optimistic: Decimal;
  confidence: Confidence;
  source: AssumptionSource;
  owner: string;
  changed_on: string;
  changed_by: string;
  reason: string;
}

const revisionRowSchema: z.ZodType<RevisionRow> = z.object({
  key: assumptionKeySchema,
  customer: z.string(),
  need: z.string(),
  pessimistic: decimalTextSchema,
  base: decimalTextSchema,
  optimistic: decimalTextSchema,
  confidence: confidenceSchema,
  source: assumptionSourceSchema,
  owner: z.string(),
  changed_on: isoDateSchema,
  changed_by: z.string(),
  reason: z.string(),
});

interface EvidenceRow {
  key: AssumptionKey;
  type: EvidenceType;
  description: string;
  reference: string;
  added_on: string;
  added_by: string;
}

const evidenceRowSchema: z.ZodType<EvidenceRow> = z.object({
  key: assumptionKeySchema,
  type: evidenceTypeSchema,
  description: z.string(),
  reference: z.string(),
  added_on: isoDateSchema,
  added_by: z.string(),
});

// What a revision needs besides its values: the F7 grounding questions,
// which may be refined over time and so are versioned with the values.
export interface Grounding {
  customer: string;
  need: string;
}

export function appendRevision(
  database: DatabaseSync,
  initiativeId: string,
  key: AssumptionKey,
  grounding: Grounding,
  revision: AssumptionRevision,
): void {
  database
    .prepare(
      `INSERT INTO assumption_revisions
         (initiative_id, key, customer, need, pessimistic, base, optimistic,
          confidence, source, owner, changed_on, changed_by, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      initiativeId,
      key,
      grounding.customer,
      grounding.need,
      revision.values.pessimistic.toString(),
      revision.values.base.toString(),
      revision.values.optimistic.toString(),
      revision.confidence,
      revision.source,
      revision.owner,
      revision.changedOn,
      revision.changedBy,
      revision.reason,
    );
}

export function appendEvidence(
  database: DatabaseSync,
  initiativeId: string,
  key: AssumptionKey,
  evidence: Evidence,
): void {
  database
    .prepare(
      `INSERT INTO evidence (initiative_id, key, type, description, reference, added_on, added_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(initiativeId, key, evidence.type, evidence.description, evidence.reference, evidence.addedOn, evidence.addedBy);
}

// Every assumption that has at least one revision, in template order.
export function readAssumptions(database: DatabaseSync, initiativeId: string): Assumption[] {
  const revisionRows: unknown[] = database
    .prepare("SELECT * FROM assumption_revisions WHERE initiative_id = ? ORDER BY id")
    .all(initiativeId);
  const evidenceRows: unknown[] = database
    .prepare("SELECT * FROM evidence WHERE initiative_id = ? ORDER BY id")
    .all(initiativeId);

  const revisions: RevisionRow[] = revisionRows.map((row: unknown): RevisionRow => revisionRowSchema.parse(row));
  const evidence: EvidenceRow[] = evidenceRows.map((row: unknown): EvidenceRow => evidenceRowSchema.parse(row));

  const assumptions: Assumption[] = [];
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    const forKey: RevisionRow[] = revisions.filter((row: RevisionRow): boolean => row.key === key);
    const latest: RevisionRow | undefined = forKey[forKey.length - 1];
    if (latest === undefined) {
      continue;
    }
    const evidenceForKey: EvidenceRow[] = evidence.filter((row: EvidenceRow): boolean => row.key === key);
    assumptions.push({
      initiativeId: initiativeId,
      key: key,
      unit: RETENTION_TEMPLATE[key].unit,
      customer: latest.customer,
      need: latest.need,
      measuresEffect: RETENTION_TEMPLATE[key].measuresEffect,
      current: toRevision(latest),
      history: forKey.slice(0, -1).map(toRevision),
      evidence: evidenceForKey.map(toEvidence),
    });
  }
  return assumptions;
}

export function readAssumption(database: DatabaseSync, initiativeId: string, key: AssumptionKey): Assumption | null {
  const all: Assumption[] = readAssumptions(database, initiativeId);
  const found: Assumption | undefined = all.find((item: Assumption): boolean => item.key === key);
  return found ?? null;
}

function toRevision(row: RevisionRow): AssumptionRevision {
  return {
    values: { pessimistic: row.pessimistic, base: row.base, optimistic: row.optimistic },
    confidence: row.confidence,
    source: row.source,
    owner: row.owner,
    changedOn: row.changed_on,
    changedBy: row.changed_by,
    reason: row.reason,
  };
}

function toEvidence(row: EvidenceRow): Evidence {
  return {
    type: row.type,
    description: row.description,
    reference: row.reference,
    addedOn: row.added_on,
    addedBy: row.added_by,
  };
}
