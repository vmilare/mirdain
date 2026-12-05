import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { User } from "../domain/portfolio.ts";
import { getGoalsSetup, writeGoalStatement } from "../service/company-goals-service.ts";
import type { GoalsSetup } from "../service/company-goals-service.ts";
import { openDatabase } from "../storage/database.ts";
import { createMcpServer } from "./server.ts";

// The analyst reads the Head of Product's text and proposes goals; they
// wait for Finance.

const RAFAEL: User = { id: "rafael-costa", name: "Rafael Costa", role: "head-of-product", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "goal-tools-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
  const [clientSide, serverSide]: [InMemoryTransport, InMemoryTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(database, (): string => "2026-12-04").connect(serverSide);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

async function callTool(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const result: unknown = await client.callTool({ name: name, arguments: args });
  return result as CallToolResult;
}

function textOf(result: CallToolResult): string {
  const first: unknown = result.content[0];
  return typeof first === "object" && first !== null && "text" in first && typeof first.text === "string" ? first.text : "";
}

describe("goal tools", (): void => {
  it("give Claude the text and the measures, and take its proposals for Finance", async (): Promise<void> => {
    writeGoalStatement(database, "Break even on EBITDA by the end of 2027.", RAFAEL, "2026-12-04");
    const read: CallToolResult = await callTool("get_company_goals", {});
    expect(textOf(read)).toContain("Break even on EBITDA");
    expect(textOf(read)).toContain("runwayMonths");
    const proposed: CallToolResult = await callTool("propose_company_goal", {
      metric: "ebitda",
      comparator: "atLeast",
      value: "0",
      byMonth: "2027-12",
      title: "EBITDA break-even by 2027",
      quote: "Break even on EBITDA by the end of 2027",
      why: "Break-even is EBITDA of zero over the year to December 2027.",
    });
    expect(proposed.isError).not.toBe(true);
    const setup: GoalsSetup = getGoalsSetup(database);
    expect(setup.goals[0]).toMatchObject({ state: "proposed", proposedBy: "Claude (MCP)", title: "EBITDA break-even by 2027" });
  });

  it("refuses a value that isn't a number", async (): Promise<void> => {
    writeGoalStatement(database, "Grow a lot.", RAFAEL, "2026-12-04");
    const result: CallToolResult = await callTool("propose_company_goal", { metric: "revenueGrowth", comparator: "atLeast", value: "a lot", byMonth: null, title: "Grow", quote: "Grow a lot", why: "?" });
    expect(result.isError).toBe(true);
  });
});
