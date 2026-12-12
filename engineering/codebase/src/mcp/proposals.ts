import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { Suggestion, SuggestionPayload } from "../domain/suggestion.ts";
import { suggestionPayloadSchema } from "../io/schemas.ts";
import { proposeSuggestion } from "../service/inbox-service.ts";

// Every tool that proposes goes through here, so every proposal is signed
// the same way and waits in the inbox (core principle 3). Shared by
// server.ts and brief-tools.ts.

export const PROPOSED_BY: string = "Claude (MCP)";

export const PROPOSE_NOTE: string =
  "This only PROPOSES: it lands in the case's suggestion inbox, and nothing changes until a person accepts it in the web app and becomes its owner.";

// The raw proposal goes through the same schema as an API request, so the
// decimals are checked and become exact Decimals before they're stored.
export function propose(database: DatabaseSync, caseId: string, today: IsoDate, raw: unknown): unknown {
  const payload: SuggestionPayload = suggestionPayloadSchema.parse(raw);
  const stored: Suggestion = proposeSuggestion(database, caseId, payload, PROPOSED_BY, today);
  return { suggestionId: stored.id, status: stored.status, note: "Waiting in the inbox for the PM's decision." };
}
