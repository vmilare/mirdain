import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import type { Attachment } from "../domain/attachment.ts";
import type { User } from "../domain/portfolio.ts";
import { addAttachment } from "../service/attachment-service.ts";
import { acceptSuggestion, listInbox } from "../service/inbox-service.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { setCompanyBar } from "../service/bar-service.ts";
import { saveBriefAnswer } from "../service/brief-service.ts";
import { addFeature, addProduct } from "../service/portfolio-service.ts";
import { openDatabase } from "../storage/database.ts";
import { createMcpServer } from "./server.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const RAFAEL: User = { ...ANA, id: "rafael-costa", name: "Rafael Costa", role: "head-of-product" };
const TODAY: string = "2026-11-18";

const PNG: Uint8Array = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const PDF: Uint8Array = new TextEncoder().encode("%PDF-1.7\n% a tiny stand-in\n");

let database: DatabaseSync;
let client: Client;

beforeEach(async (): Promise<void> => {
  database = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "Payment account" }, RAFAEL, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "Pix by chat", question: "Why?" }, ANA, "2026-10-20");
  const [clientSide, serverSide]: [InMemoryTransport, InMemoryTransport] = InMemoryTransport.createLinkedPair();
  await createMcpServer(database, (): string => TODAY).connect(serverSide);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
});

async function callTool(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const result: unknown = await client.callTool({ name: name, arguments: args });
  return result as CallToolResult;
}

function attach(kind: "screen" | "research", fileName: string, title: string, data: Uint8Array): Attachment {
  return addAttachment(database, "pix", { kind: kind, fileName: fileName, title: title }, data, ANA, TODAY);
}

describe("get_brief", (): void => {
  it("gives Claude the answers, the bar in force and the visible files", async (): Promise<void> => {
    saveBriefAnswer(database, "pix", "need", "Six taps to send a Pix", ANA, TODAY);
    setCompanyBar(database, 12, RAFAEL, TODAY);
    const screen: Attachment = attach("screen", "draft.png", "The assistant drafts the Pix", PNG);

    const result: CallToolResult = await callTool("get_brief", { featureId: "pix" });
    const first: unknown = result.content[0];
    const text: string = typeof first === "object" && first !== null && "text" in first && typeof first.text === "string" ? first.text : "";

    expect(JSON.parse(text)).toMatchObject({
      feature: { id: "pix", name: "Pix", caseId: "pix" },
      product: { name: "Digital account" },
      aimsToImprove: [],
      answers: {
        need: { part: "core", text: "Six taps to send a Pix", by: "Ana Souza" },
        theAsk: { part: "core", text: null },
        theChange: { part: "optional", text: null },
      },
      bar: { paybackMonths: 12, source: "company", setBy: "Rafael Costa" },
      attachments: [{ id: screen.id, kind: "screen", title: "The assistant drafts the Pix", mediaType: "image/png" }],
      stillMissing: {
        open: ["No metric picked for the feature to improve", "Unanswered: targetCustomer", "Unanswered: valueProposition", "Unanswered: theAsk"],
        stepsNotDesignedYet: [],
      },
    });
  });
});

describe("get_attachment", (): void => {
  it("hands a screen over as an image, in base64", async (): Promise<void> => {
    const screen: Attachment = attach("screen", "draft.png", "Draft", PNG);
    const result: CallToolResult = await callTool("get_attachment", { attachmentId: screen.id });

    expect(result.content[0]).toEqual({ type: "text", text: 'Screen 1: "Draft" (draft.png, image/png)' });
    expect(result.content[1]).toEqual({ type: "image", mimeType: "image/png", data: Buffer.from(PNG).toString("base64") });
  });

  it("hands a text file over as text", async (): Promise<void> => {
    const survey: Attachment = attach("research", "survey.md", "Survey", new TextEncoder().encode("31% would send a Pix by chat."));
    const result: CallToolResult = await callTool("get_attachment", { attachmentId: survey.id });
    expect(result.content).toEqual([{ type: "text", text: 'Research 1: "Survey" (survey.md, text/markdown)\n\n31% would send a Pix by chat.' }]);
  });

  it("hands a PDF over as an embedded document", async (): Promise<void> => {
    const pdf: Attachment = attach("research", "survey.pdf", "Survey", PDF);
    const result: CallToolResult = await callTool("get_attachment", { attachmentId: pdf.id });
    expect(result.content[1]).toEqual({
      type: "resource",
      resource: { uri: `attachment://${pdf.id}/survey.pdf`, mimeType: "application/pdf", blob: Buffer.from(PDF).toString("base64") },
    });
  });

  it("says so when there's no such file", async (): Promise<void> => {
    const result: CallToolResult = await callTool("get_attachment", { attachmentId: 99 });
    expect(result).toMatchObject({ isError: true, content: [{ type: "text", text: "No attachment 99" }] });
  });
});

describe("propose_gap", (): void => {
  it("puts a gap in the feature's inbox, waiting for the PM", async (): Promise<void> => {
    await callTool("propose_gap", {
      featureId: "pix",
      title: "Retention evidence",
      why: "Internal data is observational; it decides the payback.",
      assumption: "retentionGainAmongFeatureUsers",
    });
    const inbox: Suggestion[] = listInbox(database, "pix", "pending");
    expect(inbox).toHaveLength(1);
    expect(inbox[0]?.payload).toEqual({
      kind: "gap",
      title: "Retention evidence",
      why: "Internal data is observational; it decides the payback.",
      assumption: "retentionGainAmongFeatureUsers",
      screenRequest: null,
    });
  });

  it("asks for one more screen, naming the step and the assumption", async (): Promise<void> => {
    await callTool("propose_gap", {
      featureId: "pix",
      title: "The confirmation screen",
      why: "It decides how many customers drop off before the Pix is sent.",
      screenStep: "Confirming the Pix",
      assumption: "chatbotPixAdoption",
    });
    const gap: Suggestion | undefined = listInbox(database, "pix", "pending")[0];
    expect(gap?.payload).toMatchObject({ screenRequest: { step: "Confirming the Pix", assumption: "chatbotPixAdoption" } });

    // Accepting a gap changes nothing in the case; it's just accepted.
    const accepted: Suggestion = acceptSuggestion(database, gap?.id ?? 0, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
    expect(accepted.status).toBe("accepted");
  });

  it("refuses a screen request without its assumption, and an unknown feature", async (): Promise<void> => {
    const half: CallToolResult = await callTool("propose_gap", { featureId: "pix", title: "t", why: "w", screenStep: "Confirming" });
    const unknown: CallToolResult = await callTool("propose_gap", { featureId: "nope", title: "t", why: "w" });
    expect(half.isError).toBe(true);
    expect(unknown.isError).toBe(true);
    expect(listInbox(database, "pix", null)).toEqual([]);
  });
});
