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
import type { Suggestion } from "../domain/suggestion.ts";
import { listInbox } from "../service/inbox-service.ts";
import { addDriver } from "../service/value-driver-service.ts";
import { openDatabase } from "../storage/database.ts";
import { createMcpServer } from "./server.ts";

// Value sizing for the PM's Claude (PRD 05, section R): read the sizing,
// propose a goal; nothing changes until the PM accepts.

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const PIX: string = "pix-through-the-chatbot";

let folder: string;
let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "sizing-tools-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, "2026-12-02");
  const [clientSide, serverSide]: [InMemoryTransport, InMemoryTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(database, (): string => "2026-12-02").connect(serverSide);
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

describe("sizing tools", (): void => {
  it("give Claude each confirmed driver with its frame, band and what's missing", async (): Promise<void> => {
    const sizing: { drivers: { lever: string; frameIsDefault: boolean; frame: { id: string }[] }[]; missing: { kind: string }[] } = JSON.parse(
      textOf(await callTool("get_sizing", { featureId: PIX })),
    );
    expect(sizing.drivers[0]?.lever).toBe("monthlyRetention");
    expect(sizing.drivers[0]?.frameIsDefault).toBe(true);
    expect(sizing.drivers[0]?.frame.map((factor: { id: string }): string => factor.id)).toEqual(["reach", "effect"]);
    expect(sizing.missing.map((gap: { kind: string }): string => gap.kind)).toContain("rollout");
  });

  it("propose a goal that waits for the PM", async (): Promise<void> => {
    const before: number = listInbox(database, "taruma-pix-chatbot", "pending").length;
    const result: CallToolResult = await callTool("propose_goal", {
      featureId: PIX,
      lever: "monthlyRetention",
      factors: [
        { factorId: "reach", pessimistic: "0.06", base: "0.1", optimistic: "0.16", why: "A test justification" },
        { factorId: "effect", pessimistic: "0.003", base: "0.007", optimistic: "0.012", why: "A test justification" },
      ],
      settleMonths: 3,
      cites: [],
      confidence: "low",
      rationale: "Half the observed gap",
    });
    expect(result.isError ?? false).toBe(false);
    const pending: Suggestion[] = listInbox(database, "taruma-pix-chatbot", "pending");
    expect(pending).toHaveLength(before + 1);
    expect(pending[pending.length - 1]?.payload.kind).toBe("sizing-goal");
  });

  it("refuse a frame whose units don't end in the driver's", async (): Promise<void> => {
    const result: CallToolResult = await callTool("propose_frame", {
      featureId: PIX,
      lever: "monthlyRetention",
      factors: [
        { id: "reach", name: "Reach", unit: "share", why: "x" },
        { id: "ticket", name: "Ticket", unit: "brl", why: "x" },
      ],
      why: "Testing",
    });
    expect(result.isError).toBe(true);
  });

  it("propose a first draft of the whole sizing, standard frame included", async (): Promise<void> => {
    const result: CallToolResult = await callTool("propose_sizing_draft", {
      featureId: PIX,
      rollout: { launchMonth: 3, adoptionMonths: 6 },
      goals: [
        {
          lever: "monthlyRetention",
          values: [
            { factorId: "reach", pessimistic: "0.05", base: "0.08", optimistic: "0.12", why: "A test justification" },
            { factorId: "effect", pessimistic: "0.002", base: "0.004", optimistic: "0.006", why: "A test justification" },
          ],
          settleMonths: 3,
          cites: [],
        },
      ],
      costs: [
        {
          name: "Squad",
          costKind: "monthly",
          factors: [{ id: "amount", name: "Squad a month", unit: "brl", why: "Payroll included" }],
          values: [{ factorId: "amount", pessimistic: "180000", base: "150000", optimistic: "130000", why: "A test justification" }],
        },
      ],
      confidence: "low",
      rationale: "A first pass",
      sources: [],
    });
    expect(result.isError ?? false).toBe(false);
    const pending: Suggestion[] = listInbox(database, "taruma-pix-chatbot", "pending");
    expect(pending[pending.length - 1]?.payload.kind).toBe("sizing-draft");
  });

  it("refuse a draft that leaves a factor without values", async (): Promise<void> => {
    const result: CallToolResult = await callTool("propose_sizing_draft", {
      featureId: PIX,
      goals: [{ lever: "monthlyRetention", values: [{ factorId: "reach", pessimistic: "0.05", base: "0.08", optimistic: "0.12", why: "A test justification" }], settleMonths: 3, cites: [] }],
      costs: [],
      confidence: "low",
      rationale: "Incomplete",
      sources: [],
    });
    expect(result.isError).toBe(true);
  });
});
