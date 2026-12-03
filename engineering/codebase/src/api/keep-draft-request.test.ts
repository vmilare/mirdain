import { describe, expect, it } from "vitest";
import { keepDraftSchema } from "./requests.ts";
import type { KeepDraftRequest } from "./requests.ts";

// Keeping the analyst's draft (founder, 2026-12-02): the browser sends each
// changed value with its target as an object. A screenshot found the first
// version expecting the URL's "driver:<metric>" text instead.

describe("the keep-draft request", (): void => {
  it("reads targets as the browser sends them", (): void => {
    const body: KeepDraftRequest = keepDraftSchema.parse({
      owner: "Ana Souza",
      overrides: [
        { target: { kind: "driver", lever: "monthlyRetention" }, factorId: "gain", values: { pessimistic: "0.002", base: "0.005", optimistic: "0.01" } },
        { target: { kind: "cost", id: "draft0" }, factorId: "amount", values: { pessimistic: "180000", base: "150000", optimistic: "130000" } },
      ],
    });
    expect(body.overrides[0]?.target).toEqual({ kind: "driver", lever: "monthlyRetention" });
    expect(body.overrides[0]?.values.base.toString()).toBe("0.005");
    expect(body.overrides[1]?.target).toEqual({ kind: "cost", id: "draft0" });
  });

  it("refuses an unknown driver", (): void => {
    expect((): KeepDraftRequest =>
      keepDraftSchema.parse({ owner: "Ana", overrides: [{ target: { kind: "driver", lever: "happiness" }, factorId: "x", values: { pessimistic: "1", base: "1", optimistic: "1" } }] }),
    ).toThrow();
  });
});
