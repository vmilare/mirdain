import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import { LEVERS } from "../domain/levers.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import type { ScenarioName } from "../model/scenarios.ts";
import type { FeatureOutcome } from "../model/sizing/feature-case.ts";
import { getFeature } from "../service/portfolio-service.ts";
import { getSizing, runSizing } from "../service/sizing-service.ts";
import type { CostView, DriverSizingView, FactorView, SizingResults, SizingView } from "../service/sizing-service.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { PROPOSE_NOTE, propose } from "./proposals.ts";
import { respond } from "./respond.ts";

// Value sizing for the PM's Claude (PRD 05, section R): read what's at
// stake and what's sized; propose evidence, a goal, another frame, a cost
// or the rollout. Every proposal waits for the PM (core principle 3); only
// the model computes (core principle 1).

const featureIdField: z.ZodString = z.string().describe("The feature id, from list_portfolio");
const leverField: z.ZodString = z.string().describe(`A confirmed driver of this feature, one of: ${Object.keys(LEVERS).join(", ")}`);
const decimalField: z.ZodString = z.string().regex(/^-?\d+(\.\d+)?$/).describe('A number as text, in the model\'s units: "0.25" for 25%, "120000" for R$ 120,000');
const unitField: z.ZodEnum<{ share: "share"; count: "count"; brl: "brl"; rate: "rate"; customers: "customers" }> = z
  .enum(["share", "count", "brl", "rate", "customers"])
  .describe("share (0 to 1 of a group), count (per customer a month), brl, rate (a fraction such as a retention), customers");
const confidenceField: z.ZodEnum<{ low: "low"; medium: "medium"; high: "high" }> = z.enum(["low", "medium", "high"]);
const comparabilityField: z.ZodEnum<{ same: "same"; similar: "similar"; different: "different" }> = z.enum(["same", "similar", "different"]);

const factorField: z.ZodObject<{ id: z.ZodString; name: z.ZodString; unit: typeof unitField; why: z.ZodString }> = z.object({
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,39}$/).describe("Letters and digits, starting with a letter, e.g. over60"),
  name: z.string().min(1).describe("What the PM reads, e.g. 'Customers aged 60+'"),
  unit: unitField,
  why: z.string().min(1).describe("Why this factor is there: the brief, a risk, the product"),
});

const factorValuesField: z.ZodObject<{ factorId: z.ZodString; pessimistic: z.ZodString; base: z.ZodString; optimistic: z.ZodString; why: z.ZodString }> = z.object({
  factorId: z.string(),
  pessimistic: decimalField,
  base: decimalField,
  optimistic: decimalField,
  why: z.string().min(1).max(200).describe("One sentence for the PM: why these three values (the source, or your reasoning if it's an assumption)"),
});

interface FeatureIdArgs {
  featureId: string;
}

interface Factor {
  id: string;
  name: string;
  unit: "share" | "count" | "brl" | "rate" | "customers";
  why: string;
}

interface FactorValues {
  factorId: string;
  pessimistic: string;
  base: string;
  optimistic: string;
  why: string;
}

interface EvidenceArgs {
  featureId: string;
  lever: string;
  evidenceKind: "study" | "analogue" | "own-data";
  title: string;
  finding: string;
  strength: "controlled-test" | "before-after" | "observational" | "survey" | "expert";
  country: "same" | "similar" | "different";
  customers: "same" | "similar" | "different";
  product: "same" | "similar" | "different";
  onDriverScale: string;
  quote: string;
  sources: string[];
  date: string;
}

interface FrameArgs {
  featureId: string;
  lever: string;
  factors: Factor[];
  why: string;
}

interface GoalArgs {
  featureId: string;
  lever: string;
  factors: FactorValues[];
  settleMonths?: number | undefined;
  cites: number[];
  confidence: "low" | "medium" | "high";
  rationale: string;
}

interface CostArgs {
  featureId: string;
  name: string;
  costKind: "per-customer" | "monthly" | "one-off";
  factors: Factor[];
  values: FactorValues[];
  month?: number | undefined;
  endMonth?: number | undefined;
  confidence: "low" | "medium" | "high";
  rationale: string;
  sources: string[];
}

interface DraftGoalArgs {
  lever: string;
  factors?: Factor[] | undefined;
  values: FactorValues[];
  settleMonths: number;
  cites: number[];
  target?: { value: string; byMonth: number } | undefined;
}

interface DraftCostArgs {
  name: string;
  costKind: "per-customer" | "monthly" | "one-off";
  factors: Factor[];
  values: FactorValues[];
  month?: number | undefined;
  endMonth?: number | undefined;
}

interface DraftArgs {
  featureId: string;
  rollout?: { launchMonth: number; adoptionMonths: number } | undefined;
  goals: DraftGoalArgs[];
  costs: DraftCostArgs[];
  confidence: "low" | "medium" | "high";
  rationale: string;
  sources: string[];
}

interface RolloutArgs {
  featureId: string;
  launchMonth: number;
  adoptionMonths: number;
  rationale: string;
  sources: string[];
}

export function registerSizingTools(server: McpServer, database: DatabaseSync, today: () => IsoDate): void {
  server.registerTool(
    "get_sizing",
    {
      title: "Get value sizing",
      description:
        "Returns the value sizing step for a feature: the PM's rollout (launch month, months to full adoption); for each confirmed driver, today's value, its band (the range from value drivers), the prize (36-month net profit gained at the band's favourable end), the goal's frame (by default reach × effect) with each factor's three values, owner and cited evidence, the change across the product once in place, where the driver lands, whether a scenario goes beyond the band, and the break-even (the smallest change across the product that pays back within the company's bar, computed by the model); the feature's cost lines; the evidence cards (ids) a goal can cite; and what's still missing. Values are in the model's units. Quote the numbers; never compute your own.",
      inputSchema: { featureId: featureIdField },
      annotations: { readOnlyHint: true },
    },
    function getSizingTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => compactSizing(database, getSizing(database, args.featureId)));
    },
  );

  server.registerTool(
    "run_sizing",
    {
      title: "Run the feature's case",
      description:
        "Runs the feature's case on the product's model once everything is sized: for each scenario (pessimistic, base, optimistic), the payback month (null = doesn't pay back within 36 months), the change in the product's net profit over 36 months, and the value (DCF and EV/Sales) when the company has its valuation settings. Fails with what's missing when the case can't run yet.",
      inputSchema: { featureId: featureIdField },
      annotations: { readOnlyHint: true },
    },
    function runSizingTool(args: FeatureIdArgs): CallToolResult {
      return respond((): unknown => compactResults(runSizing(database, args.featureId)));
    },
  );

  server.registerTool(
    "propose_sizing_draft",
    {
      title: "Propose a first draft of value sizing",
      description: `The analyst's FIRST PASS of value sizing, in one go, for the PM to tweak with the model: the rollout (launch month, months to full adoption), a goal for EVERY confirmed driver (get_sizing lists them: values for every factor of its frame, the months the behaviour takes to settle, and the evidence cards it rests on; omit "factors" to use the standard frame reach × effect, whose factor ids are "reach" and "effect"), and the feature's costs (the squad monthly with payroll charges, costs per customer reached, one-offs). Suggest a target for each driver (the value it reaches and by which month), which the PM then sets. The screen shows the draft in place and runs the model on it at once; the PM changes any value and keeps it, or dismisses it. Keeping fills only what the PM hasn't set. Keep costs few and structured (at most 4 lines): the team as ONE monthly line over the months it works (first and last month), factors people (count) × time on this feature (share) × hours a month (count) × cost per hour with payroll charges (brl); customer support as a per-customer line: share of customers reached × contacts a month (count) × cost per contact (brl); running costs per customer reached; one-offs (security, legal). The PM decides which costs to keep. Send evidence first (propose_driver_evidence) so the goals can cite it. Values in the model's units. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        rollout: z.object({ launchMonth: z.number().int().min(1).max(36), adoptionMonths: z.number().int().min(0).max(36) }).optional(),
        goals: z.array(
          z.object({
            lever: leverField,
            factors: z.array(factorField).min(2).max(6).optional().describe("Omit for the standard frame: reach (share) × effect (the driver's unit)"),
            values: z.array(factorValuesField).min(1),
            settleMonths: z.number().int().min(0).max(36),
            cites: z.array(z.number().int()),
            target: z
              .object({ value: decimalField, byMonth: z.number().int().min(1).max(36) })
              .optional()
              .describe("Your suggested target for the driver (its value, in the model's units, and the case month it's reached by), e.g. the base scenario once in place; the PM sets the real one"),
          }),
        ),
        costs: z.array(
          z.object({
            name: z.string().min(1),
            costKind: z.enum(["per-customer", "monthly", "one-off"]),
            factors: z.array(factorField).min(1).max(6),
            values: z.array(factorValuesField).min(1),
            month: z.number().int().min(1).max(36).optional().describe("A one-off's month, or a monthly cost's first month (default 1)"),
            endMonth: z.number().int().min(1).max(36).optional().describe("A monthly cost's last month (omit: to the end of the case)"),
          }),
        ).max(4),
        confidence: confidenceField,
        rationale: z.string().min(1).max(400).describe("In two or three short sentences: what each goal rests on and where the costs come from"),
        sources: z.array(z.string()),
      },
    },
    function proposeDraftTool(args: DraftArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), {
          kind: "sizing-draft",
          rollout: args.rollout ?? null,
          goals: args.goals.map((goal: DraftGoalArgs): unknown => ({
            lever: goal.lever,
            factors: goal.factors ?? null,
            values: valuesOf(goal.values),
            settleMonths: goal.settleMonths,
            cites: goal.cites,
            target: goal.target ?? null,
          })),
          costs: args.costs.map((cost: DraftCostArgs): unknown => ({
            name: cost.name,
            costKind: cost.costKind,
            factors: cost.factors,
            values: valuesOf(cost.values),
            month: cost.month ?? null,
            endMonth: cost.endMonth ?? null,
          })),
          confidence: args.confidence,
          rationale: args.rationale,
          sources: args.sources,
        }),
      );
    },
  );

  server.registerTool(
    "propose_driver_evidence",
    {
      title: "Propose evidence for a driver",
      description: `Proposes one piece of evidence for how the feature can move one confirmed driver: a study (academic or industry research), an analogue (a company that did something similar, and its result) or the company's own data. Say what it found, how strong it is (controlled-test, before-after, observational: users vs non-users, survey, expert), how comparable it is to this company (country, customers, product), and what the finding means on the driver's scale, showing the arithmetic. Every fact needs its source and date; never invent a study. Say plainly when evidence is observational. Double-check: open every source (WebFetch) and copy the sentence that supports the finding into "quote"; drop what you can't confirm. Send at most four cards, the strongest. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        lever: leverField,
        evidenceKind: z.enum(["study", "analogue", "own-data"]),
        title: z.string().min(1).max(100).describe("The finding in a few words"),
        finding: z.string().min(1).max(240).describe("What it found, in its own terms, in one sentence"),
        strength: z.enum(["controlled-test", "before-after", "observational", "survey", "expert"]),
        country: comparabilityField,
        customers: comparabilityField,
        product: comparabilityField,
        onDriverScale: z.string().min(1).max(200).describe("What it means for this driver, with the arithmetic, in one sentence, e.g. '+5% 12-month retention ≈ +0.4 pt monthly among users'"),
        quote: z.string().min(1).max(300).describe("The source's own words supporting the finding, copied from the page you opened with WebFetch (or from the brief). If you can't open the source and find such a sentence, don't send the card."),
        sources: z.array(z.string()).min(1).max(2).describe("Links you opened, or the brief's file and page"),
        date: z.string().min(1).describe("When the data is from"),
      },
    },
    function proposeEvidenceTool(args: EvidenceArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), {
          kind: "driver-evidence",
          lever: args.lever,
          evidenceKind: args.evidenceKind,
          title: args.title,
          finding: args.finding,
          strength: args.strength,
          country: args.country,
          customers: args.customers,
          product: args.product,
          onDriverScale: args.onDriverScale,
          quote: args.quote,
          sources: args.sources,
          date: args.date,
        }),
      );
    },
  );

  server.registerTool(
    "propose_frame",
    {
      title: "Propose a frame for a driver's goal",
      description: `Proposes a different breakdown of one driver's goal than the default (reach × effect), when the default hides something that matters: e.g. reach split into its steps so a brief risk becomes a factor (customers over 60 × find simple mode × keep using it × effect among users), or another shape for another driver (invitations sent × acceptance rate for new users). 2 to 6 factors multiplied; exactly one factor in the driver's unit (rate for retention, brl for money, customers for new users), the rest shares or counts. Propose the frame BEFORE its values, so it isn't built backwards from a number. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        lever: leverField,
        factors: z.array(factorField).min(2).max(6),
        why: z.string().min(1).describe("Why the default doesn't fit this driver, brief or product"),
      },
    },
    function proposeFrameTool(args: FrameArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), { kind: "sizing-frame", lever: args.lever, factors: args.factors, why: args.why }),
      );
    },
  );

  server.registerTool(
    "propose_goal",
    {
      title: "Propose a goal for a driver",
      description: `Proposes pessimistic, base and optimistic values for EVERY factor of one driver's current frame (get_sizing shows the factor ids), the months the new behaviour takes to settle, and the ids of the evidence cards it rests on (cite them: the base should sit in the middle of the evidence). Factor values are never negative: the driver's direction gives the sign. Never put a business number (today's retention, balances) in a goal; those come from value drivers. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        lever: leverField,
        factors: z.array(factorValuesField).min(1),
        settleMonths: z.number().int().min(0).max(36).optional().describe("Months for the new behaviour to settle after launch"),
        cites: z.array(z.number().int()).describe("Ids of evidence cards this goal rests on"),
        confidence: confidenceField,
        rationale: z.string().min(1).describe("Why these values: how the evidence translates to this feature and its customers"),
      },
    },
    function proposeGoalTool(args: GoalArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), {
          kind: "sizing-goal",
          lever: args.lever,
          factors: valuesOf(args.factors),
          settleMonths: args.settleMonths ?? null,
          cites: args.cites,
          confidence: args.confidence,
          rationale: args.rationale,
        }),
      );
    },
  );

  server.registerTool(
    "propose_cost",
    {
      title: "Propose a cost of the feature",
      description: `Proposes one of the feature's costs, with its frame and values: per-customer (factors multiplied give BRL a month per active customer, e.g. share using it × conversations a month × cost per conversation; the model multiplies by the product's customers and adoption), monthly (one BRL factor, every month, e.g. the squad with payroll charges) or one-off (one BRL factor in a given month). Exactly one factor in brl. ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        name: z.string().min(1),
        costKind: z.enum(["per-customer", "monthly", "one-off"]),
        factors: z.array(factorField).min(1).max(6),
        values: z.array(factorValuesField).min(1),
        month: z.number().int().min(1).max(36).optional().describe("A one-off's month, or a monthly cost's first month (default 1)"),
        endMonth: z.number().int().min(1).max(36).optional().describe("A monthly cost's last month (omit: to the end of the case)"),
        confidence: confidenceField,
        rationale: z.string().min(1),
        sources: z.array(z.string()),
      },
    },
    function proposeCostTool(args: CostArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), {
          kind: "sizing-cost",
          name: args.name,
          costKind: args.costKind,
          factors: args.factors,
          values: valuesOf(args.values),
          month: args.month ?? null,
          endMonth: args.endMonth ?? null,
          confidence: args.confidence,
          rationale: args.rationale,
          sources: args.sources,
        }),
      );
    },
  );

  server.registerTool(
    "propose_rollout",
    {
      title: "Propose the feature's rollout",
      description: `Proposes when the feature launches (month 1 to 36 of the case) and how many months it takes to reach all the users it will reach (0 = all at once), with evidence where there is some (adoption curves of similar launches). ${PROPOSE_NOTE}`,
      inputSchema: {
        featureId: featureIdField,
        launchMonth: z.number().int().min(1).max(36),
        adoptionMonths: z.number().int().min(0).max(36),
        rationale: z.string().min(1),
        sources: z.array(z.string()),
      },
    },
    function proposeRolloutTool(args: RolloutArgs): CallToolResult {
      return respond((): unknown =>
        propose(database, caseOf(database, args.featureId), today(), {
          kind: "sizing-rollout",
          launchMonth: args.launchMonth,
          adoptionMonths: args.adoptionMonths,
          rationale: args.rationale,
          sources: args.sources,
        }),
      );
    },
  );
}

function caseOf(database: DatabaseSync, featureId: string): string {
  return getFeature(database, featureId).feature.initiativeId;
}

function valuesOf(factors: FactorValues[]): unknown[] {
  const values: unknown[] = [];
  for (const factor of factors) {
    values.push({ factorId: factor.factorId, values: { pessimistic: factor.pessimistic, base: factor.base, optimistic: factor.optimistic }, why: factor.why });
  }
  return values;
}

// ---------- What Claude reads: the view without its history ----------

function compactSizing(database: DatabaseSync, view: SizingView): unknown {
  return {
    targetPaybackMonth: view.targetPaybackMonth,
    horizonMonths: view.horizonMonths,
    rollout: view.rollout === null ? null : { launchMonth: view.rollout.launchMonth, adoptionMonths: view.rollout.adoptionMonths },
    drivers: view.drivers.map(compactDriver),
    costs: view.costs.map(compactCost),
    evidence: citableCards(database, view),
    missing: view.missing,
    note: "Values in the model's units. The break-even is the change across the whole product; divide by the reach to read it among the users reached.",
  };
}

function compactDriver(driver: DriverSizingView): unknown {
  return {
    lever: driver.lever,
    direction: driver.direction,
    unit: driver.unit,
    today: driver.today,
    band: driver.band,
    bandSource: driver.bandSource,
    prize36Months: driver.prize,
    frame: driver.goal.frame.factors,
    frameIsDefault: driver.goal.frameSource === "default",
    settleMonths: driver.goal.settleMonths,
    factors: driver.factors.map(compactFactor),
    changeAcrossProduct: driver.change,
    landsAt: driver.landsAt,
    beyondBand: driver.bandPlaces,
    bandReason: driver.goal.bandReason,
    breakEven: driver.breakEven,
    breakEvenAssumesImmediateBehaviour: driver.breakEvenAssumesImmediate,
  };
}

function compactCost(cost: CostView): unknown {
  return { id: cost.line.id, name: cost.line.name, kind: cost.line.kind, month: cost.line.month, factors: cost.factors.map(compactFactor) };
}

function compactFactor(view: FactorView): unknown {
  return {
    id: view.factor.id,
    name: view.factor.name,
    unit: view.factor.unit,
    values: view.current?.values ?? null,
    owner: view.current?.owner ?? null,
    cites: view.current?.cites ?? [],
  };
}

function citableCards(database: DatabaseSync, view: SizingView): unknown[] {
  const cards: unknown[] = [];
  const initiativeId: string = getFeature(database, view.featureId).feature.initiativeId;
  for (const suggestion of listSuggestions(database, initiativeId, null)) {
    if (suggestion.payload.kind === "driver-evidence") {
      cards.push(evidenceCard(suggestion));
    }
  }
  return cards;
}

function evidenceCard(suggestion: Suggestion): unknown {
  const payload: Suggestion["payload"] = suggestion.payload;
  if (payload.kind !== "driver-evidence") {
    return null;
  }
  return { id: suggestion.id, status: suggestion.status, lever: payload.lever, kind: payload.evidenceKind, title: payload.title, strength: payload.strength };
}

function compactResults(results: SizingResults): unknown {
  const scenarios: Record<string, unknown> = {};
  const names: ScenarioName[] = ["pessimistic", "base", "optimistic"];
  for (const name of names) {
    const outcome: FeatureOutcome = results.scenarios[name];
    scenarios[name] = { paybackMonth: outcome.paybackMonth, netProfitChange36Months: outcome.netImpactAtHorizon, value: outcome.value };
  }
  return { targetPaybackMonth: results.targetPaybackMonth, scenarios: scenarios };
}
