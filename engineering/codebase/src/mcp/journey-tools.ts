import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { StepCheck } from "../domain/journey.ts";
import type { ImplementationStep } from "../domain/portfolio.ts";
import { getDecisions } from "../service/decision-service.ts";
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
  brief: {
    purpose: "The PM answers who the customer is, their need, the value and the ask. Read the brief and its files; propose evidence found in them, and risks the case still carries (missing evidence is a risk). The PM's own risks are on the brief's list already: don't propose them again.",
    tools: ["get_brief", "get_attachment", "propose_evidence", "propose_gap"],
  },
  "lever-map": {
    purpose: "Value drivers (shown to the PM under that name): what makes the product succeed, its key metrics (levers) ranked by their effect on its 36-month contribution, and which of them this feature moves, up or down. The app already proposed the drivers the brief's goal points to. Propose sourced ranges, and the other drivers with their direction, including the ones the feature hurts.",
    tools: ["get_decisions", "get_lever_map", "propose_lever_range", "propose_lever_link"],
  },
  ideation: {
    purpose:
      "Value sizing (shown to the PM under that name): with the PM, size how the feature moves each confirmed driver and defend it to Finance. As soon as the step opens: read what's at stake (get_sizing: the band, the prize and the break-even); bring evidence for each confirmed driver: studies, analogues, the company's own data, with strength and comparability (propose_driver_evidence); then make ONE first draft of the whole sizing for the PM to tweak with the model (propose_sizing_draft: the rollout, a goal for every driver citing the evidence, and the costs); add the CFO's questions and the risks (propose_insight: cfo-question, challenge, risk). Later, single changes: propose_goal, propose_frame (only when reach × effect hides something that matters), propose_cost, propose_rollout. Never invent a study. The business numbers come from the value drivers and can't be changed here.",
    tools: [
      "get_decisions",
      "get_sizing",
      "run_sizing",
      "get_lever_map",
      "propose_driver_evidence",
      "propose_sizing_draft",
      "propose_insight",
      "propose_goal",
      "propose_frame",
      "propose_cost",
      "propose_rollout",
    ],
  },
  pitch: {
    purpose: "The case is being turned into the pitch for the CFO. Read and quote it; don't propose new numbers.",
    tools: ["get_decisions", "get_sizing", "run_sizing"],
  },
  approved: {
    purpose: "The CFO approved the case. Read it; nothing to propose.",
    tools: ["get_sizing", "run_sizing"],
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
        "Call this first for any feature. Returns its current step (brief, lever-map, ideation, pitch, approved), what still keeps that step from being finished, what the step is for, and the tools that fit it. Propose only for the current step: the PM decides there.",
      inputSchema: { featureId: z.string().describe("The feature id, from list_portfolio") },
      annotations: { readOnlyHint: true },
    },
    function getJourneyTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => journeyOf(database, args.featureId));
    },
  );

  // The web app no longer shows the decisions on each step (decision log,
  // 2026-11-30); Claude reads them here, so its proposals build on what the
  // PM already decided instead of reopening it.
  server.registerTool(
    "get_decisions",
    {
      title: "Get the decisions made on a feature's journey",
      description:
        "Every decision made so far on a feature, step by step, with who and when: the brief's answers, a bar estimate, the analyst's proposals the PM accepted or rejected (with the reason), gaps closed with what was found, values kept, and each move forward or back with its reason. Read it before proposing lever links, ranges or analyst cards, so you don't propose what was already rejected and you build on what was accepted.",
      inputSchema: { featureId: z.string().describe("The feature id, from list_portfolio") },
      annotations: { readOnlyHint: true },
    },
    function getDecisionsTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => getDecisions(database, args.featureId));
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
