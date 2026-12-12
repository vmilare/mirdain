import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { Attachment } from "../domain/attachment.ts";
import type { AssumptionKey, IsoDate } from "../domain/assumption.ts";
import type { PaybackTarget } from "../domain/company-goals.ts";
import { BRIEF_QUESTIONS, QUESTION_PARTS } from "../domain/brief.ts";
import type { Brief, BriefPart, BriefQuestion } from "../domain/brief.ts";
import { isTextType } from "../io/file-type.ts";
import { getAttachmentFile, getAttachments } from "../service/attachment-service.ts";
import type { AttachmentFile } from "../service/attachment-service.ts";
import { paybackTargetFor } from "../service/payback-target-service.ts";
import { SIZING_HORIZON_MONTHS } from "../service/sizing-service.ts";
import { getBrief } from "../service/brief-service.ts";
import { getMissing } from "../service/missing-service.ts";
import type { AssumedStep, MissingItem, MissingList } from "../domain/missing.ts";
import { getProductMetrics } from "../service/metrics-service.ts";
import { getFeature } from "../service/portfolio-service.ts";
import type { FeatureView } from "../service/portfolio-service.ts";
import { RETENTION_ASSUMPTION_KEYS } from "../ledger/retention-template.ts";
import { PROPOSE_NOTE, propose } from "./proposals.ts";
import { respond, respondWithError } from "./respond.ts";

// The tools that let the PM's Claude read a feature's brief and its files
// (PRD 03, R5 and R9; tech spec FR11). They only read.

type Content = CallToolResult["content"];

const featureIdField: z.ZodString = z.string().describe("The feature id, from list_portfolio");

interface FeatureIdArgs {
  featureId: string;
}

interface AttachmentIdArgs {
  attachmentId: number;
}

interface ProposeGapArgs {
  featureId: string;
  title: string;
  why: string;
  assumption?: AssumptionKey | undefined;
  screenStep?: string | undefined;
}

export function registerBriefTools(server: McpServer, database: DatabaseSync, today: () => IsoDate): void {
  server.registerTool(
    "get_brief",
    {
      title: "Get a feature's brief",
      description:
        "Returns a feature's brief: the PM's answers (customer, need, value proposition, the ask, and the optional change), the month its case must pay back by (the main company goal's month), what the product already knows (its latest metrics), and the screens and research files attached, with their ids. Read a file with get_attachment. An empty answer or part means the PM skipped it: assume, and say what you assumed.",
      inputSchema: { featureId: featureIdField },
      annotations: { readOnlyHint: true },
    },
    function getBriefTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => compactBrief(database, args.featureId));
    },
  );

  server.registerTool(
    "get_attachment",
    {
      title: "Read an attached file",
      description:
        "Returns one file attached to a brief, by its id from get_brief: a screen as an image, a text file as text, a PDF as a PDF document. Cite what you find with the file's title and the page.",
      inputSchema: { attachmentId: z.number().int().describe("The attachment id, from get_brief") },
      annotations: { readOnlyHint: true },
    },
    function getAttachmentTool(args: AttachmentIdArgs): CallToolResult {
      try {
        return { content: attachmentContent(getAttachmentFile(database, args.attachmentId)) };
      } catch (error: unknown) {
        return respondWithError(error);
      }
    },
  );

  server.registerTool(
    "propose_gap",
    {
      title: "Propose a risk the case still carries",
      description: `Proposes one risk for the brief's list of risks, where the PM also adds their own: evidence that's still missing, or something that could go wrong, why it matters to the case, and the assumption it would change (from get_template; leave it out when the gap isn't about a number). Don't say who to ask or where to look: you can't know who holds the information in the company, and finding it is the PM's job. Propose the gaps that would change the result most first. To ask for one more screen, also give screenStep (the step you can't see) together with the assumption it would change; ask only when that step would change an assumption, one screen at a time. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        title: z.string().min(1).describe('What\'s missing, in a few words, e.g. "Retention evidence"'),
        why: z.string().min(1).describe("Why it matters to the case, in one sentence: which number it moves and how much it's in doubt"),
        assumption: z.enum(RETENTION_ASSUMPTION_KEYS).optional().describe("The assumption it would change, from get_template"),
        screenStep: z.string().min(1).optional().describe("Only for a screen request: the step you can't see"),
      },
    },
    function proposeGapTool(args: ProposeGapArgs): CallToolResult {
      return respond((): unknown => {
        const caseId: string = getFeature(database, args.featureId).feature.initiativeId;
        return propose(database, caseId, today(), {
          kind: "gap",
          title: args.title,
          why: args.why,
          assumption: args.assumption ?? null,
          screenRequest: screenRequestOf(args),
        });
      });
    },
  );
}

// A screen request names the step and the assumption it would change. A
// step without an assumption is passed on as it is; the schema in propose()
// refuses it with a message naming the missing field.
function screenRequestOf(args: ProposeGapArgs): unknown {
  if (args.screenStep === undefined) {
    return null;
  }
  return { step: args.screenStep, assumption: args.assumption };
}

// A file as MCP content, after a line saying what it is.
//
// Images and PDFs are bytes, but MCP messages are JSON, which can only carry
// text. Base64 writes any bytes using 64 safe characters (A-Z, a-z, 0-9, +,
// /): every 3 bytes become 4 characters, so the file grows by a third but
// survives the trip inside a JSON string.
export function attachmentContent(file: AttachmentFile): Content {
  const attachment: Attachment = file.attachment;
  const heading: string = `${attachment.kind === "screen" ? "Screen" : "Research"} ${attachment.position}: "${attachment.title}" (${attachment.fileName}, ${attachment.mediaType})`;
  if (isTextType(attachment.mediaType)) {
    return [{ type: "text", text: `${heading}\n\n${new TextDecoder().decode(file.data)}` }];
  }
  const base64: string = Buffer.from(file.data).toString("base64");
  if (attachment.mediaType === "application/pdf") {
    return [
      { type: "text", text: heading },
      { type: "resource", resource: { uri: `attachment://${attachment.id}/${attachment.fileName}`, mimeType: attachment.mediaType, blob: base64 } },
    ];
  }
  return [
    { type: "text", text: heading },
    { type: "image", data: base64, mimeType: attachment.mediaType },
  ];
}

// What Claude needs from the brief, without ids it can't use or history it
// doesn't need.
function compactBrief(database: DatabaseSync, featureId: string): unknown {
  const view: FeatureView = getFeature(database, featureId);
  const brief: Brief = getBrief(database, featureId);
  const target: PaybackTarget = paybackTargetFor(database, SIZING_HORIZON_MONTHS);
  return {
    feature: { id: view.feature.id, name: view.feature.name, description: view.feature.description, caseId: view.feature.initiativeId },
    product: { id: view.product.id, name: view.product.name, description: view.product.description },
    // Most important first (decision log, 2026-11-30): the product metrics
    // the PM says this feature aims to improve. Use them to choose which
    // levers to propose linking.
    aimsToImprove: brief.targets.current?.metrics ?? [],
    answers: compactAnswers(brief),
    // The company's goals judge a feature (founder, 2026-12-04); its case
    // must pay back by the main goal's month. Read the goals with
    // get_company_goals.
    paybackTarget: {
      month: target.month,
      mainGoal: target.goal,
      note: "The case's month 1 is the first projected month of the company's pro forma. With no main goal that has a month, the target is the case's last month.",
    },
    productMetrics: getProductMetrics(database, view.product.id),
    attachments: compactAttachments(getAttachments(database, featureId)),
    stillMissing: compactMissing(getMissing(database, featureId)),
  };
}

// What's still open, so Claude doesn't propose a gap the PM already has,
// and the steps the PM said aren't designed yet, which Claude must assume.
function compactMissing(missing: MissingList): unknown {
  const open: string[] = [];
  for (const item of missing.items) {
    const label: string | null = openLabel(item);
    if (label !== null) {
      open.push(label);
    }
  }
  const assumed: string[] = missing.assumedSteps.map((step: AssumedStep): string => step.step);
  return { open: open, stepsNotDesignedYet: assumed, analysesDone: analysesOf(missing) };
}

// The gaps the PM closed, with what they found and where: build on them,
// don't ask again.
function analysesOf(missing: MissingList): unknown[] {
  const done: unknown[] = [];
  for (const item of missing.items) {
    if (item.kind === "gap" && item.closure !== null) {
      done.push({ gap: item.gap.title, found: item.closure.finding, source: item.closure.source, changed: item.closure.applied?.key ?? null });
    }
  }
  return done;
}

// null for a gap that's already closed.
function openLabel(item: MissingItem): string | null {
  if (item.kind === "check") {
    if (item.topic === "targets") {
      return "No metric picked for the feature to improve";
    }
    return `Unanswered: ${labelOf(item.topic)}`;
  }
  return item.closure === null ? `Risk: ${item.gap.title}` : null;
}

interface CompactAnswer {
  part: BriefPart;
  text: string | null;
  by: string | null;
}

function compactAnswers(brief: Brief): Record<string, CompactAnswer> {
  const answers: Record<string, CompactAnswer> = {};
  for (const question of BRIEF_QUESTIONS) {
    answers[labelOf(question)] = {
      part: QUESTION_PARTS[question],
      text: brief.answers[question].current?.text ?? null,
      by: brief.answers[question].current?.changedBy ?? null,
    };
  }
  return answers;
}

function labelOf(question: BriefQuestion): string {
  switch (question) {
    case "customer":
      return "targetCustomer";
    case "need":
      return "need";
    case "value":
      return "valueProposition";
    case "ask":
      return "theAsk";
    case "change":
      return "theChange";
  }
}

// Only what's on the brief: hidden files were taken off by the PM.
function compactAttachments(attachments: Attachment[]): unknown[] {
  const visible: unknown[] = [];
  for (const attachment of attachments) {
    if (attachment.hiddenOn === null) {
      visible.push({
        id: attachment.id,
        kind: attachment.kind,
        position: attachment.position,
        title: attachment.title,
        fileName: attachment.fileName,
        mediaType: attachment.mediaType,
      });
    }
  }
  return visible;
}
