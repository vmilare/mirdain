import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { Assumption, ScenarioValues } from "../domain/assumption.ts";
import type { Suggestion } from "../domain/suggestion.ts";
import { testInitiative } from "../ledger/fixtures.ts";
import type { Variance } from "../model/actuals.ts";
import { decimalFromString } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { runRetentionCase } from "../model/retention-case.ts";
import { expectDecimal, itemAt } from "../model/test-helpers.ts";
import { openDatabase } from "../storage/database.ts";
import type { StoredFrozenVersion } from "../storage/versions.ts";
import { changeAssumption, createInitiative, getCaseView, requireAssumption, runCase } from "./case-service.ts";
import type { CaseResults, CaseView } from "./case-service.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { acceptSuggestion, listAcceptedInsights, listInbox, proposeSuggestion, rejectSuggestion } from "./inbox-service.ts";
import { compareVersion, freezeCase, recordActuals } from "./version-service.ts";

const TODAY: string = "2026-11-02";

function same(value: string): ScenarioValues {
  const decimal: Decimal = decimalFromString(value);
  return { pessimistic: decimal, base: decimal, optimistic: decimal };
}

function proposeGain(database: DatabaseSync, gain: string): Suggestion {
  return proposeSuggestion(
    database,
    TEST_INITIATIVE_ID,
    {
      kind: "assumption-values",
      key: "retentionGainAmongFeatureUsers",
      customer: "Chatbot users who send Pix by chat",
      need: "Pay someone in one sentence",
      values: same(gain),
      confidence: "medium",
      rationale: "Internal retention data and the survey agree in direction",
      source: "Internal retention data",
      date: "2026",
    },
    "Claude (MCP)",
    TODAY,
  );
}

describe("case service", (): void => {
  it("runs the stored case exactly like the model on the same inputs", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());

    const results: CaseResults = runCase(database, TEST_INITIATIVE_ID);

    expect(results.scenarios.base.rows).toEqual(runRetentionCase(tarumaBaseInputs()));
    expect(results.scenarios.base.paybackMonth).toBe(16);
    expect(results.breakEven.kind).toBe("found");
  });

  it("keeps every earlier value in the history", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());

    changeAssumption(
      database,
      TEST_INITIATIVE_ID,
      "squadMonthlyCost",
      {
        customer: "-",
        need: "-",
        values: same("150000"),
        confidence: "high",
        owner: "Ana (PM)",
        reason: "Added a designer",
        source: "manual",
      },
      "Ana (PM)",
      TODAY,
    );
    const assumption: Assumption = requireAssumption(database, TEST_INITIATIVE_ID, "squadMonthlyCost");

    expectDecimal(assumption.current.values.base, "150000");
    expect(assumption.history).toHaveLength(1);
    expectDecimal(itemAt(assumption.history, 0).values.base, "120000");
  });

  it("lists what's missing and refuses to run an incomplete case", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");
    createInitiative(database, testInitiative());

    const view: CaseView = getCaseView(database, TEST_INITIATIVE_ID);

    expect(view.missing).toHaveLength(18);
    expect((): CaseResults => runCase(database, TEST_INITIATIVE_ID)).toThrow(ConflictError);
  });

  it("refuses scenario values out of order", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const values: ScenarioValues = {
      pessimistic: decimalFromString("0.01"),
      base: decimalFromString("0.02"),
      optimistic: decimalFromString("0.005"),
    };

    expect((): Assumption =>
      changeAssumption(
        database,
        TEST_INITIATIVE_ID,
        "retentionGainAmongFeatureUsers",
        { customer: "-", need: "-", values: values, confidence: "low", owner: "Ana", reason: "x", source: "manual" },
        "Ana",
        TODAY,
      ),
    ).toThrow(ValidationError);
  });

  it("reports an unknown initiative as not found", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");

    expect((): CaseView => getCaseView(database, "nope")).toThrow(NotFoundError);
  });
});

describe("suggestion inbox", (): void => {
  it("keeps a proposal out of the case until a person accepts it", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());

    proposeGain(database, "0.006");

    expectDecimal(
      requireAssumption(database, TEST_INITIATIVE_ID, "retentionGainAmongFeatureUsers").current.values.base,
      "0.01",
    );
    expect(listInbox(database, TEST_INITIATIVE_ID, "pending")).toHaveLength(1);
  });

  it("on acceptance, records the source as AI suggestion with a human owner", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const suggestion: Suggestion = proposeGain(database, "0.006");

    const decided: Suggestion = acceptSuggestion(
      database,
      suggestion.id,
      { owner: "Bruno (Data)", decidedBy: "Ana (PM)" },
      TODAY,
    );
    const assumption: Assumption = requireAssumption(database, TEST_INITIATIVE_ID, "retentionGainAmongFeatureUsers");

    expect(decided.status).toBe("accepted");
    expect(decided.decidedBy).toBe("Ana (PM)");
    expectDecimal(assumption.current.values.base, "0.006");
    expect(assumption.current.source).toBe("AI suggestion");
    expect(assumption.current.owner).toBe("Bruno (Data)");
    expect(assumption.history).toHaveLength(1);
  });

  it("refuses an acceptance without an owner", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const suggestion: Suggestion = proposeGain(database, "0.006");

    expect((): Suggestion => acceptSuggestion(database, suggestion.id, { owner: " ", decidedBy: "Ana" }, TODAY)).toThrow(
      ValidationError,
    );
  });

  it("decides a suggestion only once", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const suggestion: Suggestion = proposeGain(database, "0.006");
    rejectSuggestion(database, suggestion.id, "Ana (PM)", TODAY);

    expect((): Suggestion => acceptSuggestion(database, suggestion.id, { owner: "Ana", decidedBy: "Ana" }, TODAY)).toThrow(
      ConflictError,
    );
  });

  it("rolls back when an accepted item can't be applied", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");
    createInitiative(database, testInitiative());
    const suggestion: Suggestion = proposeSuggestion(
      database,
      TEST_INITIATIVE_ID,
      { kind: "evidence", key: "chatbotPixAdoption", type: "market-research", description: "41% would", reference: "p. 12" },
      "Claude (MCP)",
      TODAY,
    );

    expect((): Suggestion => acceptSuggestion(database, suggestion.id, { owner: "Ana", decidedBy: "Ana" }, TODAY)).toThrow(
      ConflictError,
    );
    expect(listInbox(database, TEST_INITIATIVE_ID, "pending")).toHaveLength(1);
  });

  it("turns an accepted insight into an owned item", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const suggestion: Suggestion = proposeSuggestion(
      database,
      TEST_INITIATIVE_ID,
      {
        kind: "insight",
        category: "risk",
        title: "Pix to the wrong person",
        detail: "A Pix can't be reversed.",
        sources: [],
      },
      "Claude (MCP)",
      TODAY,
    );

    acceptSuggestion(database, suggestion.id, { owner: "Carla (Risk)", decidedBy: "Ana (PM)" }, TODAY);

    expect(listAcceptedInsights(database, TEST_INITIATIVE_ID)).toEqual([
      {
        id: 1,
        initiativeId: TEST_INITIATIVE_ID,
        category: "risk",
        title: "Pix to the wrong person",
        detail: "A Pix can't be reversed.",
        sources: [],
        owner: "Carla (Risk)",
        acceptedOn: TODAY,
      },
    ]);
  });
});

describe("frozen versions and actuals", (): void => {
  it("compares actuals with the frozen version, not with later edits", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const version: StoredFrozenVersion = freezeCase(database, TEST_INITIATIVE_ID, "Approved", "base", TODAY);

    // An edit after freezing: the live case changes, the frozen one doesn't.
    changeAssumption(
      database,
      TEST_INITIATIVE_ID,
      "squadMonthlyCost",
      { customer: "-", need: "-", values: same("200000"), confidence: "high", owner: "Ana", reason: "x", source: "manual" },
      "Ana",
      TODAY,
    );
    recordActuals(database, TEST_INITIATIVE_ID, [{ month: 1, line: "squadCost", value: decimalFromString("220000") }], "Ana", TODAY);

    const variance: Variance = itemAt(compareVersion(database, version.id), 0);

    // Frozen squad cost: 120000 × 1.8 = 216000.
    expectDecimal(variance.projected, "216000");
    expectDecimal(variance.difference, "4000");
  });

  it("uses the newest actual when a month is corrected", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const version: StoredFrozenVersion = freezeCase(database, TEST_INITIATIVE_ID, "Approved", "base", TODAY);
    recordActuals(database, TEST_INITIATIVE_ID, [{ month: 1, line: "squadCost", value: decimalFromString("1") }], "Ana", TODAY);
    recordActuals(database, TEST_INITIATIVE_ID, [{ month: 1, line: "squadCost", value: decimalFromString("216000") }], "Ana", TODAY);

    const variances: Variance[] = compareVersion(database, version.id);

    expect(variances).toHaveLength(1);
    expectDecimal(itemAt(variances, 0).difference, "0");
  });

  it("reads a frozen version back from a file exactly as it was stored", (): void => {
    const folder: string = mkdtempSync(join(tmpdir(), "case-lab-test-"));
    const path: string = join(folder, "case.sqlite");
    try {
      const first: DatabaseSync = databaseWithCaseAt(path);
      const stored: StoredFrozenVersion = freezeCase(first, TEST_INITIATIVE_ID, "Approved", "base", TODAY);
      first.close();

      const reopened: DatabaseSync = openDatabase(path);
      const variances: Variance[] = compareVersion(reopened, stored.id);
      reopened.close();

      expect(variances).toEqual([]);
      expect(stored.projection.rows).toEqual(runRetentionCase(tarumaBaseInputs()));
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});

// Like databaseWithCase, but in a file, to test that values survive a reopen.
function databaseWithCaseAt(path: string): DatabaseSync {
  const inMemory: DatabaseSync = databaseWithCase(tarumaBaseInputs());
  inMemory.exec(`VACUUM INTO '${path}'`);
  inMemory.close();
  return openDatabase(path);
}
