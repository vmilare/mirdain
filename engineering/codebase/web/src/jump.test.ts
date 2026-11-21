import { describe, expect, it } from "vitest";
import { ANCHORS, targetsOf } from "./jump.ts";

describe("where a blocker jumps to", (): void => {
  it("is the empty answer's text box, or the bar", (): void => {
    expect(targetsOf({ kind: "brief-check", topic: "need" })).toEqual(["brief-need"]);
    expect(targetsOf({ kind: "brief-check", topic: "bar" })).toEqual([ANCHORS.bar]);
  });

  it("is the lever proposals, then the lever list when there are none", (): void => {
    expect(targetsOf({ kind: "no-lever-link" })).toEqual([ANCHORS.leverProposals, ANCHORS.leverList]);
  });

  it("is the first waiting card in ideation", (): void => {
    expect(targetsOf({ kind: "waiting-cards", count: 2 })).toEqual([ANCHORS.firstWaitingCard]);
  });
});
