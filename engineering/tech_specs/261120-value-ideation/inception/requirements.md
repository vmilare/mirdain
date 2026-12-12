# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source PRD:** `definitions/05-prds/05-value-ideation.md` (approved
  2026-11-20, with the founder's revision: one source for every number;
  four card kinds; adoption by kind; the ideation gate; no mock).
- **Builds on:** the case model and its three scenarios (B1–B3), the engine
  and its valuation (`../261112-engine/`, `withValuation`), the suggestion
  inbox and insights (PRD 03), the lever map and its links (PRD 04), and
  the journey with its gates and decision record (decision log,
  2026-11-20).

## The idea in one paragraph

Ideation is where the PM works the **feature's bet** on top of the
product's business. The business numbers (customers, retention, balances,
card spend, interchange, taxes) now come **from the lever map, one source
for each number**; ideation can't change them. What the PM explores are the
feature's own assumptions (how many adopt, how much retention they gain,
what it costs), each shown under the lever it moves. Dragging one reruns the
model **in the browser**, so payback and the P&L move as the PM thinks, and
nothing is saved until "Keep this value", with a reason. Beside the case,
the **analyst panel** holds four kinds of card: analogue, benchmark range,
challenge, risk. A benchmark range shows its effect on payback before the PM
adopts it. The three scenarios sit side by side with payback and value.
Ideation is finished when no card waits for a decision.

## What exists today, and what changes

| Today | After this spec |
|---|---|
| The case keeps its own copy of the product's baseline numbers | The case reads them from the product's levers; they're read-only in ideation |
| 18 assumptions, all editable the same way | 8 come from levers; 10 are the feature's, each attached to a lever (or to the feature's investment) |
| Insights (competitor, risk, CFO question, challenge, template) and value proposals, shown nowhere since the Inbox was removed | Four card kinds in the analyst panel; values proposals need a source and date, and only for the feature's assumptions |
| The model runs only on the server | The same pure model also runs in the browser, for live what-if |
| Results: payback per scenario and break-even | Also net impact and value (DCF and EV/Sales) per scenario, side by side |
| Ideation step: a "comes next" note | The ideation screen, its gate, and its decisions in the record |

## Functional requirements

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | Revision | **One source for the baseline.** A case that belongs to a feature reads 8 numbers from its product's levers: active customers at start (latest month's active users), monthly retention, retention trend, average balance, yield kept, card spend, interchange rate, revenue tax rate. Each scenario uses the lever's value as **Q1** decides. A case with no feature (tests, fixtures) keeps its stored values | Service tests: the case's inputs equal the levers; changing a lever's figure changes the case |
| FR2 | Revision | **Baseline numbers are read-only in ideation.** Changing one, importing one, or proposing values for one is refused with a message pointing to the lever map (and, for Claude, to `propose_lever_range`). The case view marks them "from the lever map", with the lever's source | Service, API and MCP tests |
| FR3 | Revision, R5 | **Each feature assumption attached to a lever.** A fixed table: chatbot share, Pix adoption and retention gain → monthly retention; conversations, AI cost, Pix value, fraud and error losses → cost to serve; squad cost, payroll charges, security cost → the feature's investment (no lever). The screen groups the feature's assumptions under their lever, and marks the levers the PM linked on the lever map | Type test (every feature key has a home); manual check |
| FR4 | R2, R3 | **Four card kinds.** *Analogue* (stored insight, category competitor): who did something similar, what happened, how this company differs. *Challenge* (categories CFO question and challenge). *Risk* (category risk). *Benchmark range* (a values proposal): three values for one feature assumption, with source and date, now required for new proposals. Every card opens with "so what for your case". Other stored kinds (the template hint) aren't shown and don't block | Service test: Tarumã's cards sort into the four kinds |
| FR5 | R4 | **Adopt, adapt, dismiss.** A benchmark range adopted becomes a new revision of its assumption: the three values, owner = who adopts, source "AI suggestion". *Adapt* opens the three values to edit first; the revision says "AI suggestion, adapted". An analogue, challenge or risk adopted is filed as considered (the pitch cites it). Dismissed cards stay visible, struck through | Service tests; history shows owner and source |
| FR6 | R8 (should) | **Effect before deciding.** A benchmark range card shows payback (base) now and with the card's values, computed by the model: "payback moves from month 16 to month 22" | Service test against `runCase` with the values applied |
| FR7 | R5 | **Live what-if.** Each feature assumption has a slider for its base value, between its pessimistic and optimistic values (widened to a benchmark's range when one was adopted). Moving it reruns the model in the browser: the result strip and the P&L follow at once. Nothing is saved; "Reset" returns to the saved values | Manual check: no visible delay on the demo laptop; a reload shows the saved values |
| FR8 | R6 | **Keep this value.** Asks for a reason; adds a revision (the new base value, the pessimistic and optimistic kept, re-ordered if needed), signed, with source "kept in ideation". It joins the ideation step's decision record | Service test; the record shows it |
| FR9 | R9 | **Three scenarios side by side.** Pessimistic, base and optimistic: payback month, 36-month net impact, and value two ways, DCF of the incremental free cash flow and incremental revenue × EV/Sales, from the engine's `withValuation`. The inputs as **Q2** decides | Service test: the three columns match the model |
| FR10 | R1 | **The result strip,** always in view on the ideation screen: net impact (36 months, base), payback against the company's bar, and break-even (the retention gain needed to pay back by the bar month) | Manual check |
| FR11 | R7 | **The standard template, said plainly.** Until company setup (PRD 02), the P&L uses the standard template's lines, and the screen says so | Manual check |
| FR12 | R1 | **The ideation screen.** Left: the result strip, the feature's assumptions grouped by lever with their sliders, the scenarios, the P&L by year. Right: the analyst panel, waiting cards first, then decided ones. Finance reads it all with no controls; a finished ideation step opens look-only, like the others | Manual check, both languages, both themes, phone width (the panel goes below) |
| FR13 | Revision | **The ideation gate and record.** Ideation is finished when no card of the four kinds waits and the case can run (no missing assumption). Its decision record lists cards adopted, adapted or dismissed, and values kept | Journey service tests |
| FR14 | Revision | **Claude knows the step.** A new MCP tool, `get_journey`: the feature's current step, what blocks it, and which tools belong to it. `propose_assumption_values` takes only the feature's assumptions and needs a source and date; `propose_insight` takes analogue, challenge or risk. The Claude skill v2 starts every session with `get_journey` | MCP tests; a run with a real Claude |
| FR15 | §9 | **Demo data and fallback.** `--fallback` pre-loads three analogues (Nubank, Itaú, Banco do Brasil, sourced), one benchmark range below the case's adoption, the two CFO challenges, and the wrong-recipient risk | Loader test |
| FR16 | — | **Both languages.** Terms: value ideation = *ideação de valor*; analyst = *analista*; keep this value = *manter este valor*; scenario = *cenário*; break-even = *ponto de equilíbrio*; analogue = *análogo*; benchmark range = *faixa de referência* | The translation test |

## Not in this spec

- **Option, question, conflict and next-step cards:** after the demo
  (founder, 2026-11-20).
- **R10, risks with owners and mitigations:** first in PRD 05's cut order;
  risks stay as cards.
- **R11, case progress:** second in the cut order. If time allows after B3,
  it's a count computed from each assumption's evidence and the lever
  ranking.
- **Company lines from setup (R7 in full):** PRD 02.
- **Chat inside the app** (option B).

## Questions for the founder (answered 2026-11-20: both recommendations)

- **Q1. The baseline in the three scenarios.** Today the case varies the
  baseline across scenarios (retention 98.3% / 98.5% / 98.7%). From the
  lever map there is one value per lever. *Recommendation:* the same
  value in all three scenarios. The scenarios then express doubt about
  the **feature's bet**, and doubt about the business stays on the lever
  map, where each range already shows how much it's worth. *Alternative:*
  pessimistic and optimistic take the lever's range ends (97.5% and 99%
  for retention), which swamps the feature's effect in noise about the
  business. Either way, the pessimistic and optimistic results shown in
  the demo change.
- **Q2. The inputs of value (R9).** DCF needs a discount rate, and EV/Sales
  needs a multiple. *Recommendation:* two company settings beside the bar,
  entered by the Head of Product with a source (the rate Finance uses; a
  multiple from listed peers), with history. *Alternative:* show payback
  and net impact only, and leave value to the pitch (PRD 06). That cuts a
  "never cut" item, so it needs your call.
