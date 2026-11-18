import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ZodError } from "zod";
import { ModelInputError } from "../model/checks.ts";
import { ConflictError, NotFoundError, ValidationError } from "../service/errors.ts";

// How every tool answers: what `work` returns, as JSON text, or an error
// message Claude can act on. Shared by server.ts and brief-tools.ts.
// Decimals become exact text through JSON.stringify (their toJSON).

export function respond(work: () => unknown): CallToolResult {
  try {
    return { content: [{ type: "text", text: JSON.stringify(work(), null, 2) }] };
  } catch (error: unknown) {
    return respondWithError(error);
  }
}

export function respondWithError(error: unknown): CallToolResult {
  return { isError: true, content: [{ type: "text", text: explain(error) }] };
}

function explain(error: unknown): string {
  if (error instanceof ZodError) {
    const problems: string[] = [];
    for (const issue of error.issues) {
      problems.push(`${issue.path.join(".")}: ${issue.message}`);
    }
    return `Invalid input. ${problems.join("; ")}`;
  }
  const expected: boolean =
    error instanceof NotFoundError ||
    error instanceof ConflictError ||
    error instanceof ValidationError ||
    error instanceof ModelInputError;
  if (expected && error instanceof Error) {
    return error.message;
  }
  // A bug: details go to the server's log (stderr), not to Claude.
  console.error(error);
  return "Unexpected error in the case server.";
}
