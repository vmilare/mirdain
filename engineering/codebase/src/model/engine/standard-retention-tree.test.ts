import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { decimalFromString } from "../decimal.ts";
import type { Decimal } from "../decimal.ts";
import { smallCaseInputs } from "../fixtures/small-case.ts";
import { tarumaBaseInputs } from "../fixtures/taruma.ts";
import { PNL_LINES, runRetentionCase } from "../retention-case.ts";
import type { PnlLine, PnlMonth, RetentionCaseInputs } from "../retention-case.ts";
import { expectDecimal, itemAt } from "../test-helpers.ts";
import { checkTree } from "./check-tree.ts";
import { STANDARD_RETENTION_TREE } from "./standard-retention-tree.ts";
import type { NodeId, TreeNode } from "./tree.ts";

describe("the standard retention tree", (): void => {
  it("passes the tree checks", (): void => {
    expect((): void => {
      checkTree(STANDARD_RETENTION_TREE);
    }).not.toThrow();
  });

  it("has a node for every P&L line", (): void => {
    const ids: NodeId[] = STANDARD_RETENTION_TREE.nodes.map((node: TreeNode): NodeId => node.id);
    for (const line of PNL_LINES) {
      expect(ids).toContain(line);
    }
  });

  it("keeps Tarumã's headline number", (): void => {
    const rows: PnlMonth[] = runRetentionCase(tarumaBaseInputs());
    expectDecimal(itemAt(rows, 35).cumulativeNetImpact, "18625318.27793997292195973380");
  });
});

// ---------- The golden master ----------
// golden-retention-case.json holds every line, every month, of seven cases
// (the small case, four Tarumã variants and the demo's three scenarios) as
// computed by the original formulas on 2026-11-12, just before they were
// deleted. Before deleting them, the engine matched them in all seven, digit
// for digit. This test keeps it that way for any future engine change.

const goldenCaseSchema = z.object({
  name: z.string(),
  inputs: z.record(z.string(), z.union([z.string(), z.number()])),
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
});
type GoldenCase = z.infer<typeof goldenCaseSchema>;

function readGoldenCases(): GoldenCase[] {
  const text: string = readFileSync(new URL("../fixtures/golden-retention-case.json", import.meta.url), "utf8");
  const parsed: unknown = JSON.parse(text);
  return z.array(goldenCaseSchema).parse(parsed);
}

function inputsOf(golden: GoldenCase): RetentionCaseInputs {
  const inputs: RetentionCaseInputs = smallCaseInputs();
  for (const [key, value] of Object.entries(golden.inputs)) {
    if (key === "horizonMonths" || key === "launchMonth") {
      inputs[key] = Number(value);
    } else if (isDecimalInput(key, inputs)) {
      inputs[key] = decimalFromString(String(value));
    } else {
      throw new Error(`Unknown input "${key}" in the golden file`);
    }
  }
  return inputs;
}

type DecimalInputKey = Exclude<keyof RetentionCaseInputs, "horizonMonths" | "launchMonth">;

function isDecimalInput(key: string, inputs: RetentionCaseInputs): key is DecimalInputKey {
  return key in inputs && key !== "horizonMonths" && key !== "launchMonth";
}

describe("the golden master: the original formulas' results", (): void => {
  const cases: GoldenCase[] = readGoldenCases();

  it("covers seven cases", (): void => {
    expect(cases.length).toBe(7);
  });

  for (const golden of cases) {
    it(`matches every line and month: ${golden.name}`, (): void => {
      const rows: PnlMonth[] = runRetentionCase(inputsOf(golden));
      expect(rows.length).toBe(golden.rows.length);
      for (let index: number = 0; index < rows.length; index++) {
        const row: PnlMonth = itemAt(rows, index);
        const expected: Record<string, string | number> = itemAt(golden.rows, index);
        for (const line of PNL_LINES) {
          expectLine(line, row, String(expected[line]));
        }
      }
    });
  }
});

function expectLine(line: PnlLine, row: PnlMonth, expected: string): void {
  expect(`${line}, month ${row.month}: ${row[line].toString()}`).toBe(`${line}, month ${row.month}: ${expected}`);
}

// ---------- The two worlds, by hand ----------
// Carried over from the original bridge's tests, now run through the engine.
// smallCaseInputs: 1000 customers, 90% retention, half become feature users
// and gain 5 points from month 2.

function customers(inputs: RetentionCaseInputs, month: number): PnlMonth {
  return itemAt(runRetentionCase(inputs), month - 1);
}

describe("the standard tree's customers", (): void => {
  it("keeps both worlds equal before launch", (): void => {
    const month1: PnlMonth = customers(smallCaseInputs(), 1);
    expectDecimal(month1.customersWithout, "900");
    expectDecimal(month1.customersWith, "900");
    expectDecimal(month1.featureUsers, "0");
    expectDecimal(month1.incrementalCustomers, "0");
  });

  it("adds the retention gain to feature users from launch", (): void => {
    // Without = 810. Feature users = 450 × 0.95 = 427.5; others = 405.
    const month2: PnlMonth = customers(smallCaseInputs(), 2);
    expectDecimal(month2.customersWithout, "810");
    expectDecimal(month2.featureUsers, "427.5");
    expectDecimal(month2.customersWith, "832.5");
    expectDecimal(month2.incrementalCustomers, "22.5");
  });

  it("compounds the gap month after month", (): void => {
    // Feature users = 427.5 × 0.95 = 406.125; others = 405 × 0.9 = 364.5.
    const month3: PnlMonth = customers(smallCaseInputs(), 3);
    expectDecimal(month3.customersWith, "770.625");
    expectDecimal(month3.incrementalCustomers, "41.625");
  });

  it("erodes the baseline in both worlds when the trend is negative", (): void => {
    const inputs: RetentionCaseInputs = smallCaseInputs();
    inputs.launchMonth = 3;
    inputs.baselineRetentionTrendPerMonth = decimalFromString("-0.1");
    // Month 1: 1000 × 0.9 = 900. Month 2: 900 × 0.8 = 720.
    expectDecimal(customers(inputs, 2).customersWithout, "720");
  });

  it("gives no customers kept when the gain is zero", (): void => {
    const inputs: RetentionCaseInputs = smallCaseInputs();
    inputs.retentionGainAmongFeatureUsers = decimalFromString("0");
    for (const row of runRetentionCase(inputs)) {
      const kept: Decimal = row.incrementalCustomers;
      expect(kept.isZero()).toBe(true);
    }
  });

  it("refuses a trend that pushes retention below zero, naming the month", (): void => {
    const inputs: RetentionCaseInputs = smallCaseInputs();
    inputs.baselineMonthlyRetention = decimalFromString("0.1");
    inputs.baselineRetentionTrendPerMonth = decimalFromString("-0.06");
    expect((): PnlMonth[] => runRetentionCase(inputs)).toThrow('"baselineRetention" in month 3');
  });

  it("refuses a gain that pushes feature users' retention above 100%", (): void => {
    const inputs: RetentionCaseInputs = smallCaseInputs();
    inputs.retentionGainAmongFeatureUsers = decimalFromString("0.2");
    expect((): PnlMonth[] => runRetentionCase(inputs)).toThrow('"featureGroupRetention" in month 2');
  });

  it("refuses a launch month outside the horizon", (): void => {
    const inputs: RetentionCaseInputs = smallCaseInputs();
    inputs.launchMonth = 4;
    expect((): PnlMonth[] => runRetentionCase(inputs)).toThrow("Launch month");
  });
});
