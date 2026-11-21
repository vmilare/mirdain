import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { User } from "../domain/portfolio.ts";
import { decimalFromString } from "../model/decimal.ts";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { runCase } from "./case-service.ts";
import type { CaseResults } from "./case-service.ts";
import { ForbiddenError, ValidationError } from "./errors.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "./fixtures.ts";
import { getCompanyValuation, setCompanyValuation } from "./valuation-service.ts";
import type { ValuationChange } from "./valuation-service.ts";

const RAFAEL: User = { id: "rafael-costa", name: "Rafael Costa", role: "head-of-product", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const ANA: User = { ...RAFAEL, id: "ana-souza", name: "Ana Souza", role: "pm" };
const CARLA: User = { ...RAFAEL, id: "carla-mendes", name: "Carla Mendes", role: "finance" };

const SETTINGS: ValuationChange = {
  annualDiscountRate: decimalFromString("0.2"),
  evSalesMultiple: decimalFromString("4"),
  source: "Finance's budget memo; listed digital banks",
};

describe("the company's valuation settings (PRD 05, R9)", (): void => {
  it("are set by the Head of Product, keep their history, and value every scenario", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    expect(runCase(database, TEST_INITIATIVE_ID).scenarios.base.value).toBeNull();

    setCompanyValuation(database, SETTINGS, RAFAEL, "2026-11-20");
    setCompanyValuation(database, { ...SETTINGS, evSalesMultiple: decimalFromString("3.5") }, RAFAEL, "2026-11-21");

    expect(getCompanyValuation(database).current?.evSalesMultiple.toString()).toBe("3.5");
    expect(getCompanyValuation(database).history).toHaveLength(1);
    const results: CaseResults = runCase(database, TEST_INITIATIVE_ID);
    expect(results.valuation?.setBy).toBe("Rafael Costa");
    expect(results.scenarios.pessimistic.value).not.toBeNull();
    // Discounting makes a paying case worth less than its undiscounted sum.
    expect(results.scenarios.base.value?.presentValue.lessThan(results.scenarios.base.netImpactAtHorizon)).toBe(true);
  });

  it("can't be set by a PM or by Finance", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    expect((): unknown => setCompanyValuation(database, SETTINGS, ANA, "2026-11-20")).toThrow(ForbiddenError);
    expect((): unknown => setCompanyValuation(database, SETTINGS, CARLA, "2026-11-20")).toThrow(ForbiddenError);
  });

  it("refuses a rate outside 0 to 1, a multiple outside 0 to 30, and no source", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const bad: ValuationChange[] = [
      { ...SETTINGS, annualDiscountRate: decimalFromString("20") },
      { ...SETTINGS, annualDiscountRate: decimalFromString("0") },
      { ...SETTINGS, evSalesMultiple: decimalFromString("40") },
      { ...SETTINGS, source: "  " },
    ];
    for (const change of bad) {
      expect((): unknown => setCompanyValuation(database, change, RAFAEL, "2026-11-20")).toThrow(ValidationError);
    }
  });

  it("gives each scenario its net impact at the last month", (): void => {
    const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
    const results: CaseResults = runCase(database, TEST_INITIATIVE_ID);
    const last: string = results.scenarios.base.rows[results.scenarios.base.rows.length - 1]?.cumulativeNetImpact.toString() ?? "";
    expect(results.scenarios.base.netImpactAtHorizon.toString()).toBe(last);
  });
});
