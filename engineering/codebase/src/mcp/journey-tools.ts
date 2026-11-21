import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { StepCheck } from "../domain/journey.ts";
import type { ImplementationStep } from "../domain/portfolio.ts";
import { checkCurrentStep } from "../service/journey-service.ts";
import { getFeature } from "../service/portfolio-service.ts";
import type { FeatureView } from "../service/portfolio-service.ts";
import { respond } from "./respond.ts";

// Where a feature is on its journey, for the PM's Claude (PRD 05, FR14).
// On 2026-11-20 Claude, asked for lever proposals, proposed a change to a
// case number instead: it couldn't see which step the feature was at. This
// tool says the step, what still blocks it, and which tools belong to it,
// so proposals land where the PM can decide them.

// What each step is for, and the tools that fit it. Proposals made for a
// later step wait until the PM gets there.
interface StepGuide {
  purpose: string;
  tools: string[];
}

const STEP_GUIDES: Record<ImplementationStep, StepGuide> = {
  idea: {
    purpose: "The idea is recorded. The PM continues to the brief.",
    tools: ["get_brief"],
  },
  brief: {
    purpose: "The PM answers who the customer is, their need, the value and the ask. Read the brief and its files; propose evidence found in them and gaps the case needs.",
    tools: ["get_brief", "get_attachment", "propose_evidence", "propose_gap"],
  },
  "lever-map": {
    purpose: "The product's levers, ranked by their effect on its 36-month contribution. Propose sourced ranges for the levers and which levers this feature moves.",
    tools: ["get_lever_map", "propose_lever_range", "propose_lever_link"],
  },
  ideation: {
    purpose: "The feature's bet on top of the business. Propose analyst cards: analogues, challenges and risks (propose_insight), and benchmark ranges for the feature's own assumptions (propose_assumption_values, with source and date). The business numbers come from the lever map and can't be changed here.",
    tools: ["get_case", "run_case", "get_lever_map", "propose_insight", "propose_assumption_values"],
  },
  pitch: {
    purpose: "The case is being turned into the pitch for the CFO. Read and quote it; don't propose new numbers.",
    tools: ["get_case", "run_case"],
  },
  approved: {
    purpose: "The CFO approved the case. Read it; nothing to propose.",
    tools: ["get_case", "run_case"],
  },
};

interface FeatureIdArgs {
  featureId: string;
}

export function registerJourneyTools(server: McpServer, database: DatabaseSync): void {
  server.registerTool(
    "get_journey",
    {
      title: "Get where a feature is on its journey",
      description:
        "Call this first for any feature. Returns its current step (idea, brief, lever-map, ideation, pitch, approved), what still keeps that step from being finished, what the step is for, and the tools that fit it. Propose only for the current step: the PM decides there.",
      inputSchema: { featureId: z.string().describe("The feature id, from list_portfolio") },
      annotations: { readOnlyHint: true },
    },
    function getJourneyTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => journeyOf(database, args.featureId));
    },
  );
}

function journeyOf(database: DatabaseSync, featureId: string): unknown {
  const view: FeatureView = getFeature(database, featureId);
  const check: StepCheck = checkCurrentStep(database, featureId);
  const guide: StepGuide = STEP_GUIDES[check.step];
  return {
    feature: view.feature.name,
    caseId: view.feature.initiativeId,
    step: check.step,
    finished: check.blockers.length === 0,
    stillNeeded: check.blockers,
    purpose: guide.purpose,
    tools: guide.tools,
  };
}
