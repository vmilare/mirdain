import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type { LeverDirection, LeverId } from "../domain/levers.ts";
import { isoDateSchema, leverDirectionSchema, leverIdSchema } from "../io/schemas.ts";

// The key metrics a feature moves, and which way, as the PM confirmed them
// (PRD 04, R4; value drivers, decision log 2026-11-30). Only ever added; a
// metric confirmed twice keeps its newest direction and reason.

export interface LeverLink {
  lever: LeverId;
  direction: LeverDirection;
  why: string;
  acceptedOn: IsoDate;
  acceptedBy: string;
}

interface LinkRow {
  lever: LeverId;
  direction: LeverDirection;
  why: string;
  accepted_on: string;
  accepted_by: string;
}

const linkRowSchema: z.ZodType<LinkRow> = z.object({
  lever: leverIdSchema,
  direction: leverDirectionSchema,
  why: z.string(),
  accepted_on: isoDateSchema,
  accepted_by: z.string(),
});

export function appendLeverLink(database: DatabaseSync, featureId: string, link: LeverLink): void {
  database
    .prepare("INSERT INTO lever_links (feature_id, lever, direction, why, accepted_on, accepted_by) VALUES (?, ?, ?, ?, ?, ?)")
    .run(featureId, link.lever, link.direction, link.why, link.acceptedOn, link.acceptedBy);
}

// One link per lever, the newest.
export function readLeverLinks(database: DatabaseSync, featureId: string): Map<LeverId, LeverLink> {
  const rows: unknown[] = database
    .prepare("SELECT lever, direction, why, accepted_on, accepted_by FROM lever_links WHERE feature_id = ? ORDER BY id")
    .all(featureId);
  const links: Map<LeverId, LeverLink> = new Map<LeverId, LeverLink>();
  for (const row of rows) {
    const parsed: LinkRow = linkRowSchema.parse(row);
    links.set(parsed.lever, { lever: parsed.lever, direction: parsed.direction, why: parsed.why, acceptedOn: parsed.accepted_on, acceptedBy: parsed.accepted_by });
  }
  return links;
}
