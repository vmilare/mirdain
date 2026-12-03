import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import { LEVERS } from "../domain/levers.ts";
import { getLeverMap } from "../service/lever-map-service.ts";
import type { LeverMap, RankedLever } from "../service/lever-map-service.ts";
import { getFeature } from "../service/portfolio-service.ts";
import { PROPOSE_NOTE, propose } from "./proposals.ts";
import { respond } from "./respond.ts";

// The lever map for the PM's Claude (PRD 04): read the ranked levers, and
// propose benchmark ranges and the levers a feature moves. Only the model
// ranks; Claude only proposes inputs a person accepts (core principles 1, 3).

const featureIdField: z.ZodString = z.string().describe("The feature id, from list_portfolio");
const leverField: z.ZodString = z.string().describe(`The lever, one of: ${Object.keys(LEVERS).join(", ")}`);

interface FeatureIdArgs {
  featureId: string;
}

interface ProposeRangeArgs {
  featureId: string;
  lever: string;
  low: string;
  high: string;
  source: string;
  date: string;
  why: string;
}

interface ProposeLinkArgs {
  featureId: string;
  lever: string;
  direction: "up" | "down";
  why: string;
}

export function registerLeverTools(server: McpServer, database: DatabaseSync, today: () => IsoDate): void {
  server.registerTool(
    "get_lever_map",
    {
      title: "Get the value drivers",
      description:
        "Returns the value drivers step (the lever map): the key metrics (levers) of the feature's product, ranked by how much the product's contribution margin over 36 months changes when each lever moves across its range (computed by the model). Each lever has today's value, unit, range and where the range comes from (an accepted benchmark, the product's history, or a default ±10% with no source), its source, owner and confidence, and, when the PM confirmed that the feature moves it, which way and whether that helps or hurts the result (the model's call). Quote the numbers; never compute your own.",
      inputSchema: { featureId: featureIdField },
      annotations: { readOnlyHint: true },
    },
    function getLeverMapTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => compactMap(getLeverMap(database, args.featureId)));
    },
  );

  server.registerTool(
    "propose_lever_range",
    {
      title: "Propose a benchmark range for a lever",
      description: `Proposes a plausible range for one lever of the product, from a study or published data you found: low, high, the source, its date, and why it applies to this product. Make a first pass when the value drivers step opens: every lever with no source (origin "default") or suggested (no product figure gives it), then those resting only on history. The range must include today's value. Prefer real evidence over the product's own history or the default; never invent a source. Values in the model's units: "0.985" for 98.5%, "2000" for R$ 2,000. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        lever: leverField,
        low: z.string().describe("The low end, as text in the model's units"),
        high: z.string().describe("The high end, as text in the model's units"),
        source: z.string().min(1).describe("The study or data, named so the PM can find it"),
        date: z.string().min(1).describe("When the data is from"),
        why: z.string().min(1).describe("Why it applies to this product, in one sentence"),
      },
    },
    function proposeRangeTool(args: ProposeRangeArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), {
          kind: "lever-range",
          lever: args.lever,
          low: args.low,
          high: args.high,
          source: args.source,
          date: args.date,
          why: args.why,
        }),
      );
    },
  );

  server.registerTool(
    "propose_lever_link",
    {
      title: "Propose a value driver: a key metric the feature moves, and which way",
      description: `Proposes that the feature moves one of the product's key metrics (levers, from get_lever_map) up or down, and why, from its brief and risks. Propose the ones it hurts too (a simpler flow may raise cost to serve): the model then shows the PM whether each helps or hurts the result, and the CFO will ask about the downsides. The app already proposes the drivers the brief's goal points to; don't repeat those. Only the product's key metrics; the feature's own numbers, like adoption, are not drivers. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        lever: leverField,
        direction: z.enum(["up", "down"]).describe("Which way the feature moves the metric: up or down"),
        why: z.string().min(1).describe("Why the feature moves this metric that way, in one sentence"),
      },
    },
    function proposeLinkTool(args: ProposeLinkArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), { kind: "lever-link", lever: args.lever, direction: args.direction, why: args.why }),
      );
    },
  );
}

// Proposals land on the feature's case, where the inbox already lives.
function caseOf(database: DatabaseSync, featureId: string): string {
  return getFeature(database, featureId).feature.initiativeId;
}

function compactMap(map: LeverMap): unknown {
  return {
    product: map.productName,
    note: "Ranked by the product's cumulative contribution margin over 36 months, in BRL; netProfitChange is the same lever's effect on the 36-month net profit (after the product's fixed costs and the tax on profit). A lever with inContribution false comes after the contribution and can't move it. Computed by the model.",
    contributionToday: map.result,
    netProfitToday: map.netProfit,
    levers: map.ranked.map(
      (item: RankedLever): unknown => ({
        lever: item.lever.id,
        label: item.lever.label,
        // The product figures it's computed from; suggested when none.
        fromFigures: item.lever.figures,
        suggested: item.lever.suggested,
        unit: item.lever.unit,
        today: item.lever.value,
        range: { low: item.lever.range.low, high: item.lever.range.high, origin: item.lever.range.origin, source: item.lever.range.source },
        change: item.swing,
        netProfitChange: item.netProfitSwing,
        inContribution: item.inContribution,
        source: item.lever.source,
        confidence: item.lever.confidence,
        featureMovesIt: item.link === null ? null : { direction: item.link.direction, effect: item.effect, why: item.link.why },
      }),
    ),
    missing: map.missing,
  };
}
