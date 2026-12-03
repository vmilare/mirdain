import type { StepBlocker } from "../../src/domain/journey.ts";
import type { Wire } from "./wire.ts";

// Clicking what still blocks a step takes the PM to it (founder,
// 2026-11-20): the empty answer, the bar, the lever proposals, the first
// waiting card. The targets are element ids the screens set; the first one
// on the page wins, so a blocker can name a fallback.

// The page anchors, in one place so a screen and the finish panel can't
// drift apart.
export const ANCHORS = {
  bar: "brief-bar",
  targets: "brief-targets",
  leverProposals: "lever-proposals",
  leverList: "lever-list",
  firstWaitingCard: "first-waiting-card",
  featureBet: "feature-bet",
  rollout: "sizing-rollout",
  costs: "sizing-costs",
  pitchFreeze: "pitch-freeze",
} as const;

// Each driver's panel on value sizing.
export function driverAnchor(lever: string): string {
  return `sizing-driver-${lever}`;
}

export function targetsOf(blocker: Wire<StepBlocker>): string[] {
  switch (blocker.kind) {
    case "brief-check":
      // Each brief answer's text box is `brief-<question>` (AnswerField.tsx).
      if (blocker.topic === "bar") {
        return [ANCHORS.bar];
      }
      if (blocker.topic === "targets") {
        return [ANCHORS.targets];
      }
      return [`brief-${blocker.topic}`];
    case "pending-lever-proposals":
      return [ANCHORS.leverProposals];
    case "no-lever-link":
      // Links are accepted from the analyst's proposals; without any, the
      // levers themselves.
      return [ANCHORS.leverProposals, ANCHORS.leverList];
    case "waiting-cards":
      return [ANCHORS.firstWaitingCard];
    case "sizing-rollout":
      return [ANCHORS.rollout];
    case "sizing-goal":
    case "sizing-band":
    case "sizing-target":
      return [driverAnchor(blocker.lever)];
    case "sizing-no-costs":
    case "sizing-cost-values":
      return [ANCHORS.costs];
    case "pitch-not-frozen":
      return [ANCHORS.pitchFreeze];
  }
}

const FLASH_MS: number = 1600;

// Scrolls the first target found into the middle of the screen, puts the
// keyboard focus there when it's a field, and flashes it so the eye lands
// on it. Returns false when none is on the page.
export function jumpTo(ids: string[]): boolean {
  for (const id of ids) {
    const target: HTMLElement | null = document.getElementById(id);
    if (target !== null) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
        // preventScroll: the smooth scroll above is already on its way.
        target.focus({ preventScroll: true });
      }
      target.classList.add("is-flashed");
      window.setTimeout((): void => target.classList.remove("is-flashed"), FLASH_MS);
      return true;
    }
  }
  return false;
}
