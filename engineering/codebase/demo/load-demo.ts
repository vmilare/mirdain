import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { ScenarioValues } from "../src/domain/assumption.ts";
import { assumptionsTemplate } from "../src/io/excel.ts";
import { decimalFromString } from "../src/model/decimal.ts";
import { addEvidence, changeAssumption, createInitiative, getCaseView } from "../src/service/case-service.ts";
import { proposeSuggestion } from "../src/service/inbox-service.ts";
import { openDatabase } from "../src/storage/database.ts";
import {
  DEMO_ASSUMPTIONS,
  DEMO_EARLIER_SQUAD_COST,
  DEMO_INITIATIVE,
  DEMO_SUGGESTIONS,
  PM,
} from "./taruma-case.ts";
import type { DemoAssumption } from "./taruma-case.ts";

// Loads Tarumã's fictional case into a fresh demo database: `npm run demo`.
// It only ever writes to its own file, which it deletes first, so it can't
// touch the PM's real cases in data/cases.sqlite.

export const DEMO_DATABASE_PATH: string = "data/demo.sqlite";

// The baseline as the PM's analyst would send it: the assumptions template,
// filled in. The demo can show "import the baseline from Excel" with it.
export const DEMO_BASELINE_PATH: string = "data/taruma-baseline.xlsx";

// Fixed dates so the demo looks the same every time it's loaded.
const SET_UP_ON: string = "2026-10-20";
const REVISED_ON: string = "2026-10-27";
const PROPOSED_ON: string = "2026-10-29";

function toValues(values: [string, string, string]): ScenarioValues {
  return {
    pessimistic: decimalFromString(values[0]),
    base: decimalFromString(values[1]),
    optimistic: decimalFromString(values[2]),
  };
}

function loadAssumption(database: DatabaseSync, item: DemoAssumption): void {
  // The squad cost gets an earlier value first, so its card shows history.
  if (item.key === "squadMonthlyCost") {
    changeAssumption(
      database,
      DEMO_INITIATIVE.id,
      item.key,
      {
        customer: item.customer,
        need: item.need,
        values: toValues(DEMO_EARLIER_SQUAD_COST),
        confidence: "medium",
        owner: item.owner,
        reason: "First estimate, before the security review",
        source: "manual",
      },
      PM,
      SET_UP_ON,
    );
  }
  const changedOn: string = item.key === "squadMonthlyCost" ? REVISED_ON : SET_UP_ON;
  changeAssumption(
    database,
    DEMO_INITIATIVE.id,
    item.key,
    {
      customer: item.customer,
      need: item.need,
      values: toValues(item.values),
      confidence: item.confidence,
      owner: item.owner,
      reason: item.reason,
      source: "manual",
    },
    PM,
    changedOn,
  );
  for (const evidence of item.evidence) {
    addEvidence(database, DEMO_INITIATIVE.id, item.key, {
      type: evidence.type,
      description: evidence.description,
      reference: evidence.reference,
      addedOn: SET_UP_ON,
      addedBy: PM,
    });
  }
}

export async function loadDemo(path: string, baselinePath: string): Promise<void> {
  if (existsSync(path)) {
    rmSync(path);
  }
  rmSync(`${path}-wal`, { force: true });
  rmSync(`${path}-shm`, { force: true });
  mkdirSync(dirname(path), { recursive: true });

  const database: DatabaseSync = openDatabase(path);
  createInitiative(database, DEMO_INITIATIVE);
  for (const item of DEMO_ASSUMPTIONS) {
    loadAssumption(database, item);
  }
  for (const payload of DEMO_SUGGESTIONS) {
    proposeSuggestion(database, DEMO_INITIATIVE.id, payload, "Claude (MCP)", PROPOSED_ON);
  }
  writeFileSync(baselinePath, await assumptionsTemplate(getCaseView(database, DEMO_INITIATIVE.id), "en"));
  database.close();
}

// Runs only when this file is started directly (`node demo/load-demo.ts`),
// not when a test imports it.
if (import.meta.main) {
  await loadDemo(DEMO_DATABASE_PATH, DEMO_BASELINE_PATH);
  console.log(`Demo case loaded into ${DEMO_DATABASE_PATH}; baseline written to ${DEMO_BASELINE_PATH}.`);
  console.log("Start it with: npm run api:demo and npm run web. Script: engineering/codebase/docs/demo-script.md");
}
