import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import type { Assumption } from "../domain/assumption.ts";
import type { User } from "../domain/portfolio.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { requireAssumption } from "../service/case-service.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "../service/fixtures.ts";
import { listInbox } from "../service/inbox-service.ts";
import { addFeature, addProduct } from "../service/portfolio-service.ts";
import { createMcpServer } from "./server.ts";

// A real MCP client talks to our server through an in-memory pipe: the same
// protocol Claude uses, without starting a process.

const TEST_USER: User = {
  id: "ana-souza",
  name: "Ana Souza",
  role: "pm",
  addedOn: "2026-10-20",
  addedBy: "Carla Mendes",
  removedOn: null,
  removedBy: null,
};

let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  database = databaseWithCase(tarumaBaseInputs());
  const [clientSide, serverSide]: [InMemoryTransport, InMemoryTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(database, (): string => "2026-11-02").connect(serverSide);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
});

// callTool's declared type also covers an old protocol shape our server never
// sends; the cast picks the current one.
async function callTool(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const result: unknown = await client.callTool({ name: name, arguments: args });
  return result as CallToolResult;
}

// The JSON a tool answered with, or the error text when it failed.
function textOf(result: CallToolResult): string {
  const first: unknown = result.content[0];
  if (typeof first === "object" && first !== null && "text" in first && typeof first.text === "string") {
    return first.text;
  }
  throw new Error("Tool answered without text");
}

describe("MCP server", (): void => {
  it("offers no tool that accepts or rejects a suggestion (core principle 3)", async (): Promise<void> => {
    const tools: Tool[] = (await client.listTools()).tools;
    const names: string[] = tools.map((tool: Tool): string => tool.name);

    expect(names).toEqual([
      "list_portfolio",
      "list_cases",
      "start_case",
      "get_template",
      "get_case",
      "run_case",
      "list_suggestions",
      "propose_assumption_values",
      "propose_evidence",
      "propose_insight",
      "get_brief",
      "get_attachment",
      "propose_gap",
      "get_lever_map",
      "propose_lever_range",
      "propose_lever_link",
      "get_sizing",
      "run_sizing",
      "propose_sizing_draft",
      "propose_driver_evidence",
      "propose_frame",
      "propose_goal",
      "propose_cost",
      "propose_rollout",
      "get_journey",
      "get_decisions",
      "get_company_goals",
      "propose_company_goal",
      "get_company_statements",
      "get_launch_plan",
    ]);
    for (const name of names) {
      expect(name).not.toMatch(/accept|reject|decide|approve/);
    }
  });

  it("lists the company's products and each feature's case id", async (): Promise<void> => {
    addProduct(database, { name: "Digital account", description: "" }, TEST_USER, "2026-11-02");
    addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, TEST_USER, "2026-11-02");

    const answer: unknown = JSON.parse(textOf(await callTool("list_portfolio", {})));

    expect(answer).toEqual({
      company: "Not set up yet",
      products: [{ id: "digital-account", name: "Digital account", kind: "existing", features: [{ id: "pix", name: "Pix", caseId: "pix", step: "brief" }] }],
    });
  });

  it("runs the model and returns its numbers as exact text", async (): Promise<void> => {
    const result: CallToolResult = await callTool("run_case", { caseId: TEST_INITIATIVE_ID });
    const answer: unknown = JSON.parse(textOf(result));

    expect(answer).toMatchObject({
      scenarios: { base: { paybackMonth: 16 } },
      breakEvenForBaseScenario: { kind: "found", retentionGain: "0.00638407293599804921413465308" },
    });
  });

  it("puts a proposal in the inbox without changing the case", async (): Promise<void> => {
    const result: CallToolResult = await callTool("propose_assumption_values", {
      caseId: TEST_INITIATIVE_ID,
      key: "retentionGainAmongFeatureUsers",
      customer: "Chatbot users who send Pix by chat",
      need: "Pay in one sentence",
      pessimistic: "0.003",
      base: "0.007",
      optimistic: "0.012",
      confidence: "low",
      rationale: "Halved the observational gap",
      source: "Internal retention data",
      date: "2026",
    });
    const gain: Assumption = requireAssumption(database, TEST_INITIATIVE_ID, "retentionGainAmongFeatureUsers");

    expect(result.isError).toBeFalsy();
    expect(listInbox(database, TEST_INITIATIVE_ID, "pending")).toHaveLength(1);
    expect(gain.current.values.base.toString()).toBe("0.01");
  });

  it("refuses a value that isn't a number, explaining why", async (): Promise<void> => {
    const result: CallToolResult = await callTool("propose_assumption_values", {
      caseId: TEST_INITIATIVE_ID,
      key: "interchangeRate",
      customer: "-",
      need: "-",
      pessimistic: "0,6%",
      base: "0.007",
      optimistic: "0.008",
      confidence: "low",
      rationale: "-",
      source: "-",
      date: "-",
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("values.pessimistic");
  });

  it("answers an unknown case with a clear message", async (): Promise<void> => {
    const result: CallToolResult = await callTool("get_case", { caseId: "nope" });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe('No initiative "nope"');
  });

  it("starts a case with nothing in it yet", async (): Promise<void> => {
    const result: CallToolResult = await callTool("start_case", {
      id: "pix-whatsapp",
      name: "Pix through WhatsApp",
      question: "Should we add WhatsApp?",
      horizonMonths: 24,
      launchMonth: 6,
      targetPaybackMonth: 18,
    });

    expect(JSON.parse(textOf(result))).toMatchObject({ assumptions: [], missing: expect.arrayContaining(["squadMonthlyCost"]) });
  });
});
