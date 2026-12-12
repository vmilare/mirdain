import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { PERIOD_KINDS } from "../model/company/financials.ts";
import type { PeriodKind } from "../model/company/financials.ts";
import { getCompanyBurn, getCompanyStatements } from "../service/company-financials-service.ts";
import { getLaunchPlan } from "../service/launch-plan-service.ts";
import { respond } from "./respond.ts";

// What the analyst can read about the company and its new products
// (PRD 02, R9 in part; PRD 08, R2): the past statements Finance uploaded,
// with cash burn and runway, and a new product's launch plan. Read only:
// the analyst grounds its evidence and questions in them, and every
// number it quotes stays the model's (core principles 1 and 3).

interface StatementsArgs {
  period: PeriodKind;
}

interface LaunchPlanArgs {
  productId: string;
}

export function registerCompanyTools(server: McpServer, database: DatabaseSync): void {
  server.registerTool(
    "get_company_statements",
    {
      title: "Get the company's past statements",
      description:
        "Returns the company's past statements as Finance uploaded them: the income statement split by product, the balance sheet and the cash flow statement, by month, quarter, twelve months to date (ltm) or year, with each product's own P&L lines; plus cash burn and runway. Empty before Finance uploads. Use it to ground evidence and questions in the company's own figures; quote them, never recompute them.",
      inputSchema: {
        period: z.enum(PERIOD_KINDS).default("ltm").describe("month, quarter, ltm or year (default ltm: the shortest answer)"),
      },
      annotations: { readOnlyHint: true },
    },
    function getStatementsTool(args: StatementsArgs): CallToolResult {
      return respond((): unknown => ({ statements: getCompanyStatements(database, args.period), burn: getCompanyBurn(database).burn }));
    },
  );

  server.registerTool(
    "get_launch_plan",
    {
      title: "Get a new product's launch plan",
      description:
        "Returns a product not sold yet's launch plan: each key metric's planned value, its source, who entered it, its confidence and its history, and which values are still missing. A new product's case runs from zero against this plan. Use it to challenge a planned value with analogues or benchmarks; the product team changes the plan in the web app.",
      inputSchema: {
        productId: z.string().min(1).describe("The product's id, e.g. taruma-investments"),
      },
      annotations: { readOnlyHint: true },
    },
    function getLaunchPlanTool(args: LaunchPlanArgs): CallToolResult {
      return respond((): unknown => getLaunchPlan(database, args.productId));
    },
  );
}
