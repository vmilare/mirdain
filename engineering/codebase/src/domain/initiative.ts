import type { IsoDate } from "./assumption.ts";

// The only template so far (F19). Monetization and cost reduction come later.
export type InitiativeTemplate = "retention";

// The case a PM is building: the question they started from and the
// settings that aren't assumptions.
export interface Initiative {
  id: string;
  name: string;
  // The question-first entry point, e.g. "Is Pix through our chatbot a good
  // idea, and how do I defend it?"
  question: string;
  template: InitiativeTemplate;
  horizonMonths: number;
  launchMonth: number;
  // The month the CFO expects payback by; drives the break-even (F14).
  targetPaybackMonth: number;
  createdOn: IsoDate;
}
