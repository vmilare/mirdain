import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import { openDatabase } from "../storage/database.ts";
import { appendStatusChange } from "../storage/status.ts";
import { createMcpServer } from "./server.ts";

// The journey for the PM's Claude (PRD 05, FR14).

let folder: string;
let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "journey-tools-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
  const [clientSide, serverSide]: [InMemoryTransport, InMemoryTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(database, (): string => "2026-11-20").connect(serverSide);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

interface Journey {
  step: string;
  finished: boolean;
  stillNeeded: { kind: string }[];
  tools: string[];
}

async function journey(): Promise<Journey> {
  const result: unknown = await client.callTool({ name: "get_journey", arguments: { featureId: "pix-through-the-chatbot" } });
  const first: unknown = (result as CallToolResult).content[0];
  const text: string = typeof first === "object" && first !== null && "text" in first && typeof first.text === "string" ? first.text : "";
  const parsed: Journey = JSON.parse(text);
  return parsed;
}

describe("get_journey", (): void => {
  it("says the step, what still blocks it, and the tools that fit it", async (): Promise<void> => {
    const atBrief: Journey = await journey();
    expect(atBrief.step).toBe("brief");
    expect(atBrief.finished).toBe(false);
    expect(atBrief.stillNeeded[0]?.kind).toBe("brief-check");
    expect(atBrief.tools).toContain("propose_gap");
    expect(atBrief.tools).not.toContain("propose_assumption_values");
  });

  it("points Claude to the ideation tools once the feature is there", async (): Promise<void> => {
    appendStatusChange(database, "feature", "pix-through-the-chatbot", { step: "ideation", changedOn: "2026-11-20", changedBy: "Ana Souza", reason: null });
    const atIdeation: Journey = await journey();
    expect(atIdeation.step).toBe("ideation");
    expect(atIdeation.stillNeeded).toEqual([{ kind: "waiting-cards", count: 7 }]);
    expect(atIdeation.tools).toEqual(["get_case", "run_case", "get_lever_map", "propose_insight", "propose_assumption_values"]);
  });
});
