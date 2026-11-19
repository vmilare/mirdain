import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type { LeverId } from "../domain/levers.ts";
import { isoDateSchema, leverIdSchema } from "../io/schemas.ts";

// The levers a feature moves, as the PM accepted them (PRD 04, R4). Only
// ever added; a lever linked twice keeps its newest reason.

export interface LeverLink {
  lever: LeverId;
  why: string;
  acceptedOn: IsoDate;
  acceptedBy: string;
}

interface LinkRow {
  lever: LeverId;
  why: string;
  accepted_on: string;
  accepted_by: string;
}

const linkRowSchema: z.ZodType<LinkRow> = z.object({
  lever: leverIdSchema,
  why: z.string(),
  accepted_on: isoDateSchema,
  accepted_by: z.string(),
});

export function appendLeverLink(database: DatabaseSync, featureId: string, link: LeverLink): void {
  database
    .prepare("INSERT INTO lever_links (feature_id, lever, why, accepted_on, accepted_by) VALUES (?, ?, ?, ?, ?)")
    .run(featureId, link.lever, link.why, link.acceptedOn, link.acceptedBy);
}

// One link per lever, the newest.
export function readLeverLinks(database: DatabaseSync, featureId: string): Map<LeverId, LeverLink> {
  const rows: unknown[] = database
    .prepare("SELECT lever, why, accepted_on, accepted_by FROM lever_links WHERE feature_id = ? ORDER BY id")
    .all(featureId);
  const links: Map<LeverId, LeverLink> = new Map<LeverId, LeverLink>();
  for (const row of rows) {
    const parsed: LinkRow = linkRowSchema.parse(row);
    links.set(parsed.lever, { lever: parsed.lever, why: parsed.why, acceptedOn: parsed.accepted_on, acceptedBy: parsed.accepted_by });
  }
  return links;
}
