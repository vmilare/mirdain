import type { GoalProposal } from "../src/domain/company-goals.ts";
import { decimalFromString } from "../src/model/decimal.ts";

// Tarumã's goals for the next few years, as Rafael (Head of Product) would
// write them in Company setup, and the three goals the analyst would
// propose from them (founder, 2026-12-04). All fictional (core principle
// 6). Without the fallback the text is written live; with it, the text and
// the proposals are loaded, and Carla accepts them live.

export const DEMO_GOALS_TEXT: string =
  "Over the next three years we want to reach EBITDA break-even by the end of 2027 without raising again, keep growing revenue at least 20% a year, and never let the runway fall below 18 months.";

export const FALLBACK_COMPANY_GOALS: GoalProposal[] = [
  {
    fact: { metric: "ebitda", comparator: "atLeast", value: decimalFromString("0"), byMonth: "2027-12" },
    title: "EBITDA break-even by 2027",
    quote: "reach EBITDA break-even by the end of 2027",
    why: "Break-even is EBITDA of at least zero over the twelve months to December 2027.",
  },
  {
    fact: { metric: "revenueGrowth", comparator: "atLeast", value: decimalFromString("0.2"), byMonth: "2027-12" },
    title: "Grow revenue 20% a year",
    quote: "keep growing revenue at least 20% a year",
    why: "Net revenue in 2027 at least 20% above 2026's, the first full year the pro forma covers.",
  },
  {
    fact: { metric: "runwayMonths", comparator: "atLeast", value: decimalFromString("18"), byMonth: null },
    title: "Never under 18 months of runway",
    quote: "never let the runway fall below 18 months",
    why: "A limit: at least 18 months of runway in every projected month.",
  },
];
