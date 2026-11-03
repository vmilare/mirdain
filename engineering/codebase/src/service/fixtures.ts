import type { DatabaseSync } from "node:sqlite";
import { testInitiative } from "../ledger/fixtures.ts";
import { RETENTION_ASSUMPTION_KEYS } from "../ledger/retention-template.ts";
import type { RetentionCaseInputs } from "../model/retention-case.ts";
import { openDatabase } from "../storage/database.ts";
import { changeAssumption, createInitiative } from "./case-service.ts";

// Test helpers: a fresh database with a complete case in it.

export const TEST_INITIATIVE_ID: string = "taruma-pix-chatbot";

export function databaseWithCase(inputs: RetentionCaseInputs): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  createInitiative(database, testInitiative());
  for (const key of RETENTION_ASSUMPTION_KEYS) {
    changeAssumption(
      database,
      TEST_INITIATIVE_ID,
      key,
      {
        customer: "Active account holders",
        need: "Send a Pix without hunting through menus",
        values: { pessimistic: inputs[key], base: inputs[key], optimistic: inputs[key] },
        confidence: "medium",
        owner: "Ana (PM)",
        reason: "First estimate",
        source: "manual",
      },
      "Ana (PM)",
      "2026-10-29",
    );
  }
  return database;
}
