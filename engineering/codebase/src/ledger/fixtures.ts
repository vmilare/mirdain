import type { Assumption, AssumptionKey, Evidence } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import type { Decimal } from "../model/decimal.ts";
import type { RetentionCaseInputs } from "../model/retention-case.ts";
import { RETENTION_ASSUMPTION_KEYS, RETENTION_TEMPLATE } from "./retention-template.ts";

// Test data for the ledger and the layers above it.

export function testInitiative(): Initiative {
  return {
    id: "taruma-pix-chatbot",
    name: "Pix through the chatbot",
    question: "Is Pix through our chatbot a good idea, and how do I defend it?",
    template: "retention",
    horizonMonths: 36,
    launchMonth: 4,
    targetPaybackMonth: 24,
    createdOn: "2026-10-29",
  };
}

// One assumption with the same value in all three scenarios.
export function testAssumption(key: AssumptionKey, value: Decimal, evidence: Evidence[]): Assumption {
  return {
    initiativeId: "taruma-pix-chatbot",
    key: key,
    unit: RETENTION_TEMPLATE[key].unit,
    customer: "Active account holders",
    need: "Send a Pix without hunting through menus",
    measuresEffect: RETENTION_TEMPLATE[key].measuresEffect,
    current: {
      values: { pessimistic: value, base: value, optimistic: value },
      confidence: "medium",
      source: "manual",
      owner: "Ana (PM)",
      changedOn: "2026-10-29",
      changedBy: "Ana (PM)",
      reason: "First estimate",
    },
    history: [],
    evidence: evidence,
  };
}

// Every assumption of the template, taken from a set of model inputs.
export function testAssumptionsFrom(inputs: RetentionCaseInputs): Assumption[] {
  const assumptions: Assumption[] = [];
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    assumptions.push(testAssumption(key, inputs[key], []));
  }
  return assumptions;
}

export function testEvidence(type: Evidence["type"]): Evidence {
  return {
    type: type,
    description: `Some ${type}`,
    reference: "test",
    addedOn: "2026-10-29",
    addedBy: "Ana (PM)",
  };
}
