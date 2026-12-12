import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type { CompanyGoal } from "../domain/company-goals.ts";
import { decimalTextSchema, isoMonthSchema } from "../io/schemas.ts";
import { GOAL_COMPARATORS, GOAL_METRICS, GOAL_UNITS, metricAt } from "../model/company/goals.ts";
import type { GoalComparator, GoalMetric, MetricReading } from "../model/company/goals.ts";
import type { Decimal } from "../model/decimal.ts";
import { companyProjection } from "../service/company-financials-service.ts";
import type { CompanyProjection } from "../service/company-financials-service.ts";
import { getGoalsSetup, proposeCompanyGoal } from "../service/company-goals-service.ts";
import type { GoalsSetup } from "../service/company-goals-service.ts";
import { PROPOSED_BY } from "./proposals.ts";
import { respond } from "./respond.ts";

// The company's goals for the analyst (PRD 02, R2; founder, 2026-12-04):
// read what the Head of Product wrote, and propose at most three goals the
// model can check. The analyst translates words into facts; it never
// invents a value the text doesn't state (core principles 1 and 3).
// Finance accepts each proposal in the web app.

const METRIC_MEANINGS: Record<GoalMetric, string> = {
  netRevenue: "net revenue over the twelve months to the month, in BRL",
  revenueGrowth: "net revenue over the twelve months to the month against the twelve before, as a fraction (0.2 = 20% a year)",
  ebitda: "EBITDA over the twelve months to the month, in BRL (0 = break-even)",
  ebitdaMargin: "EBITDA ÷ net revenue over the twelve months to the month, as a fraction",
  netIncome: "net income over the twelve months to the month, in BRL",
  cash: "cash at the month's end, in BRL",
  runwayMonths: "months of cash left at the last three months' net burn",
};

interface ProposeGoalArgs {
  metric: GoalMetric;
  comparator: GoalComparator;
  value: string;
  byMonth: string | null;
  title: string;
  quote: string;
  why: string;
}

export function registerGoalTools(server: McpServer, database: DatabaseSync, today: () => IsoDate): void {
  server.registerTool(
    "get_company_goals",
    {
      title: "Get the company's goals",
      description:
        "Returns what the Head of Product wrote as the company's goals for the next few years, the goals already proposed or in force (at most 3), the measures a goal can use with their units, and each measure's value at the last actual month and the months the pro forma covers (computed by the model). Read it before proposing goals.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    function getGoalsTool(): CallToolResult {
      return respond((): unknown => goalsForClaude(database));
    },
  );

  server.registerTool(
    "propose_company_goal",
    {
      title: "Propose a company goal",
      description:
        "Proposes one goal translated from the Head of Product's text: a measure, at least or at most, a value in the measure's unit, and the month to reach it by (YYYY-MM), or no month for a limit that must hold in every month (e.g. cash never below R$ 150M). Use only values the text states; for a relative aim (\"grow 20% a year\") use a ratio measure; skip anything too vague to check and say so. Quote the words it comes from. Propose at most 3, the main aim first. It only PROPOSES: Finance accepts or dismisses it in the web app.",
      inputSchema: {
        metric: z.enum(GOAL_METRICS).describe(`The measure: ${GOAL_METRICS.join(", ")}`),
        comparator: z.enum(GOAL_COMPARATORS).describe("atLeast or atMost"),
        value: z.string().describe('The value in the measure\'s unit, as text: "0" for break-even, "0.2" for 20%, "150000000" for R$ 150M, "18" for 18 months'),
        byMonth: isoMonthSchema.nullable().describe("The month to reach it by (YYYY-MM), or null for a limit that must always hold"),
        title: z.string().min(1).describe("A short name, e.g. \"EBITDA break-even by 2027\""),
        quote: z.string().min(1).describe("The words of the text it comes from, copied exactly"),
        why: z.string().min(1).describe("How the words became this goal, in one sentence"),
      },
    },
    function proposeGoalTool(args: ProposeGoalArgs): CallToolResult {
      return respond((): unknown => {
        const value: Decimal = decimalTextSchema.parse(args.value);
        const goal: CompanyGoal = proposeCompanyGoal(
          database,
          { fact: { metric: args.metric, comparator: args.comparator, value: value, byMonth: args.byMonth }, title: args.title, quote: args.quote, why: args.why },
          PROPOSED_BY,
          today(),
        );
        return { goalId: goal.id, state: goal.state, note: "Waiting for Finance to accept or dismiss it in Company setup." };
      });
    },
  );
}

function goalsForClaude(database: DatabaseSync): unknown {
  const setup: GoalsSetup = getGoalsSetup(database);
  const projection: CompanyProjection | null = companyProjection(database);
  const lastActual: number = projection === null ? -1 : projection.actuals.length - 1;
  const measures: unknown[] = GOAL_METRICS.map((metric: GoalMetric): unknown => {
    const reading: MetricReading | null = projection === null ? null : metricAt(projection.actuals, lastActual, metric);
    return { metric: metric, unit: GOAL_UNITS[metric], meaning: METRIC_MEANINGS[metric], atLastActualMonth: reading };
  });
  return {
    text: setup.statement,
    maxGoals: setup.max,
    goals: setup.goals.map((goal: CompanyGoal): unknown => ({ id: goal.id, title: goal.title, fact: goal.fact, state: goal.state, main: goal.main, quote: goal.quote })),
    measures: measures,
    lastActualMonth: projection?.actuals[lastActual]?.month ?? null,
    projectionEndsIn: projection?.baseline[projection.baseline.length - 1]?.month ?? null,
  };
}
