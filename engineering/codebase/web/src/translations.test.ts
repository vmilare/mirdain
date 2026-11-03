import { describe, expect, it } from "vitest";
import { RETENTION_ASSUMPTION_KEYS } from "../../src/ledger/retention-template.ts";
import { PNL_LINES } from "../../src/model/retention-case.ts";
import en from "../locales/en.json" with { type: "json" };
import ptBR from "../locales/pt-BR.json" with { type: "json" };

// Every key, as a dotted path: { a: { b: "x" } } → ["a.b"].
function keysOf(tree: unknown, prefix: string): string[] {
  if (typeof tree !== "object" || tree === null) {
    return [prefix];
  }
  const keys: string[] = [];
  for (const [name, child] of Object.entries(tree)) {
    const path: string = prefix === "" ? name : `${prefix}.${name}`;
    for (const key of keysOf(child, path)) {
      keys.push(key);
    }
  }
  return keys;
}

describe("translation files", (): void => {
  it("have the same keys in English and Portuguese", (): void => {
    expect(keysOf(ptBR, "").sort()).toEqual(keysOf(en, "").sort());
  });

  it("label every assumption and every P&L line", (): void => {
    const keys: string[] = keysOf(en, "");
    for (const key of RETENTION_ASSUMPTION_KEYS) {
      expect(keys).toContain(`assumption.label.${key}`);
    }
    for (const line of PNL_LINES) {
      expect(keys).toContain(`pnl.lines.${line}`);
    }
  });
});
