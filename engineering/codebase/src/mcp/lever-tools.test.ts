import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { listInbox } from "../service/inbox-service.ts";
import { openDatabase } from "../storage/database.ts";
import { createMcpServer } from "./server.ts";

let folder: string;
let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "lever-tools-"));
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

async function callTool(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const result: unknown = await client.callTool({ name: name, arguments: args });
  return result as CallToolResult;
}

function textOf(result: CallToolResult): string {
  const first: unknown = result.content[0];
  return typeof first === "object" && first !== null && "text" in first && typeof first.text === "string" ? first.text : "";
}

describe("lever tools", (): void => {
  it("give Claude the ranked levers with their ranges and changes", async (): Promise<void> => {
    const map: { levers: { lever: string; range: { origin: string } }[] } = JSON.parse(textOf(await callTool("get_lever_map", { featureId: "pix-through-the-chatbot" })));
    expect(map.levers).toHaveLength(12);
    expect(map.levers.find((item: { lever: string }): boolean => item.lever === "monthlyRetention")?.range.origin).toBe("history");
  });

  it("put a benchmark range and a link in the inbox, waiting for the PM", async (): Promise<void> => {
    await callTool("propose_lever_range", {
      featureId: "pix-through-the-chatbot",
      lever: "monthlyRetention",
      low: "0.975",
      high: "0.99",
      source: "Digital accounts study (fictional)",
      date: "2025",
      why: "Comparable churn",
    });
    await callTool("propose_lever_link", { featureId: "pix-through-the-chatbot", lever: "costToServePerUser", direction: "up", why: "AI and fraud costs per user" });
    const kinds: string[] = listInbox(database, "taruma-pix-chatbot", "pending").map((item: Suggestion): string => item.payload.kind);
    expect(kinds).toContain("lever-range");
    expect(kinds).toContain("lever-link");
  });

  it("refuse a lever that isn't in the library", async (): Promise<void> => {
    const result: CallToolResult = await callTool("propose_lever_link", { featureId: "pix-through-the-chatbot", lever: "chatbotPixAdoption", why: "x" });
    expect(result.isError).toBe(true);
  });
});
