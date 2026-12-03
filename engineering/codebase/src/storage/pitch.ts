import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import { isoDateSchema } from "../io/schemas.ts";

// Frozen pitches (PRD 06, R5 and R8): the case as it stood when the PM
// froze it for approval. Only ever added; the content is the case in its
// JSON form, never changed after.

export interface StoredPitchVersion {
  version: number;
  content: string;
  frozenOn: IsoDate;
  frozenBy: string;
}

interface PitchRow {
  version: number;
  content: string;
  frozen_on: string;
  frozen_by: string;
}

const pitchRowSchema: z.ZodType<PitchRow> = z.object({
  version: z.number().int(),
  content: z.string(),
  frozen_on: isoDateSchema,
  frozen_by: z.string(),
});

export function appendPitchVersion(database: DatabaseSync, featureId: string, version: StoredPitchVersion): void {
  database
    .prepare("INSERT INTO pitch_versions (feature_id, version, content, frozen_on, frozen_by) VALUES (?, ?, ?, ?, ?)")
    .run(featureId, version.version, version.content, version.frozenOn, version.frozenBy);
}

// Oldest first.
export function readPitchVersions(database: DatabaseSync, featureId: string): StoredPitchVersion[] {
  const rows: unknown[] = database.prepare("SELECT version, content, frozen_on, frozen_by FROM pitch_versions WHERE feature_id = ? ORDER BY id").all(featureId);
  const versions: StoredPitchVersion[] = [];
  for (const row of rows) {
    const parsed: PitchRow = pitchRowSchema.parse(row);
    versions.push({ version: parsed.version, content: parsed.content, frozenOn: parsed.frozen_on, frozenBy: parsed.frozen_by });
  }
  return versions;
}
