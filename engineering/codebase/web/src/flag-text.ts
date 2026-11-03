import type { AssumptionFlag } from "../../src/ledger/confidence.ts";
import type { Translate } from "./react-helpers.ts";
import type { Wire } from "./wire.ts";

// The sentence for a ledger flag (F7), in the current language.
export function flagSentence(flag: Wire<AssumptionFlag>, t: Translate): string {
  if (flag.kind === "confidence-above-evidence") {
    return t("flag.confidence-above-evidence", {
      set: t(`confidence.${flag.set}`),
      suggested: t(`confidence.${flag.suggested}`),
    });
  }
  return t(`flag.${flag.kind}`);
}
