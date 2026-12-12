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
import { createMcpServer } from "./server.ts";

// What the analyst reads about the company and its new products.

let folder: string;
let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "company-tools-"));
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

describe("company tools", (): void => {
  it("gives the past statements, empty before Finance uploads", async (): Promise<void> => {
    const result: CallToolResult = await callTool("get_company_statements", {});
    expect(result.isError).toBeFalsy();
    const parsed: { statements: { periods: unknown[] }; burn: unknown } = JSON.parse(textOf(result));
    expect(parsed.statements.periods).toEqual([]);
    expect(parsed.burn).toBeNull();
  });

  it("gives the demo's new product's launch plan, complete", async (): Promise<void> => {
    const result: CallToolResult = await callTool("get_launch_plan", { productId: "taruma-investments" });
    const parsed: { rows: { lever: string; current: { source: string } | null }[]; missing: string[] } = JSON.parse(textOf(result));
    expect(parsed.missing).toEqual([]);
    expect(parsed.rows[0]?.lever).toBe("newUsersPerMonth");
    expect(parsed.rows[0]?.current?.source).toContain("Analogue");
  });

  it("refuses a launch plan for a product sold today, in words", async (): Promise<void> => {
    const result: CallToolResult = await callTool("get_launch_plan", { productId: "digital-account" });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("figures");
  });
});
