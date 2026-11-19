# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source PRD:** `definitions/05-prds/04-lever-map.md` (approved
  2026-11-18, with the founder's answers: rank by the 36-month contribution
  margin; ranges from an accepted benchmark, else 12-month history, else
  ±10% unsourced; no separate mock).
- **Builds on:** the engine (`../261112-engine/`: a driver tree described as
  data, `rankInputsBySwing`), the product figures of PRD 01, the brief and
  suggestion inbox of PRD 03, and the roles of 2026-11-18 (the product team
  acts, Finance reads).

## The idea in one paragraph

The engine today has one tree: the feature's incremental case. This spec
adds the **product's own business as a second standard tree**: customers
(new users in, retention out), revenue per customer (yield kept on balances
plus card interchange), taxes, cost to serve and acquisition, adding up to
the **product's contribution margin over 36 months**. Each input of that
tree is a **lever**, labelled by where it comes from (company, domain or
market), with today's value, unit, range, source, owner and confidence.
The model moves each lever across its range and **ranks the levers by the
change in reais**. The analyst proposes **benchmark ranges** and **links
between the feature and the levers it moves**; the PM accepts or rejects
them. The map opens from the feature, as the second step of its journey.

## What exists today, and what changes

| Today | After this spec |
|---|---|
| One standard tree: the feature's incremental case | A second standard tree: the product's baseline P&L, with its own tests |
| The engine compounds a stock by a rate (`compound`) | A new operation, `stock`: last month × rate + an inflow (new users) |
| Product figures: users, revenue, cost to serve, acquisition, NPS | Also the drivers of revenue: average balance, yield kept, card spend, interchange rate, each monthly and sourced |
| `rankInputsBySwing` exists but nothing uses it | The lever map ranks the product's levers with it |
| Suggestions: values, evidence, insights, gaps | Also benchmark ranges for a lever, and links from a feature to a lever |
| The feature page: Brief / Case | Brief / Lever map / Case |

## Functional requirements

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | R3 | **A stock operation in the engine.** `stock`: month 1 = start × rate + inflow; every later month = last month × rate + inflow. Checked like every other operation (units, bounds) | Engine unit tests, hand-worked |
| FR2 | R3, R8 | **The product tree.** Inputs: active users at start, monthly retention, retention trend per month, new users per month, average balance, monthly yield kept, card spend per user, interchange rate, cost to serve per user, CAC, revenue tax rate. Formulas: users (stock), revenue per user, gross and net revenue, cost to serve, acquisition, monthly and cumulative contribution. Result: cumulative contribution at month 36. No feature-only numbers (R8) | Hand-worked tests: one month by hand, and month 36 against a loop |
| FR3 | R2 | **More product figures.** Four monthly inputs join PRD 01's: average balance per user, yield kept on balances, card spend per user, interchange rate. Demo data for 12 months, consistent with the Pix case (R$ 2,000, 0.7%, R$ 1,200, 0.7% in October) | Storage and loader tests |
| FR4 | R1, R2 | **The levers.** Each tree input is a lever with: label (company: users, new users, retention, cost to serve, CAC; domain: balance, card spend, interchange, tax rate; market: retention trend and yield, which move with competitors and the Selic rate), today's value (latest month, or the Pix case's base for the trend), unit, source, owner (who entered the figure) and confidence | Service tests |
| FR5 | R2b | **The range of each lever, in order:** an accepted benchmark (low, high, source, date); else the lever's low and high over the last 12 months, sourced "Tarumã operating figures, Nov 2025 to Oct 2026"; else ±10% labelled "default range, no source", low confidence. A history is "flat" when it never moved (revised in U2: a size threshold called 0.3 points of retention "flat", though it's worth millions). The ±10% stays between 0 and 1 for a fraction. The origin is shown | Service tests for each origin |
| FR6 | R3 | **The ranking.** `rankInputsBySwing` on the product tree: each lever from low to high, the others at today's value; result: cumulative contribution at month 36; sorted by the size of the change, which is shown in R$ next to each lever, with its sign (a cost lowers it) | Service test: Tarumã's order; the swings match the model |
| FR7 | R5, R2b | **Benchmark ranges from the analyst.** A new suggestion kind, `lever-range`: lever, low, high, source, date, why it applies. MCP tool `propose_lever_range`. The PM accepts it (it becomes the lever's range, append-only, signed) or rejects it | Service and MCP tests |
| FR8 | R4 | **Feature links.** A new suggestion kind, `lever-link`: the lever a feature moves and why. MCP tool `propose_lever_link`. Accepted links highlight the lever on that feature's map, with the reason | Service and MCP tests |
| FR9 | — | **Claude reads the map.** MCP tool `get_lever_map` (product id or feature id): the levers in rank order with value, range and origin, swing, and the feature's accepted links | MCP test |
| FR10 | R7 | **No signed profile yet.** Until company setup (PRD 02), the map says its values come from the product's figures entered in the app, not a signed company profile | Manual check |
| FR11 | R1 to R4 | **The screen.** The feature page gets Brief / Lever map / Case. The map: a ranked bar chart of the swings (Recharts, as decided on 2026-11-12), one row per lever with its label chip, today's value and the change; the feature's linked levers highlighted with the reason; click a lever for value, unit, range and its origin, source, owner, confidence. Proposed ranges and links appear as the analyst's (dashed), with Accept and Reject. Finance reads it all, with no buttons | Manual check, both languages, both themes, phone width |
| FR12 | — | **Demo data and fallback.** `npm run demo` loads the four new figures; `--fallback` also pre-loads a benchmark range for retention and the Pix links (retention, cost to serve) as proposals | Loader test |
| FR13 | — | **Both languages.** Terms: value lever = *alavanca de valor*; lever map = *mapa de alavancas*; plausible range = *faixa plausível*; company / domain / market = *empresa / setor / mercado* | The translation test |

## Not in this spec

- **R6, adding and hiding levers** (a "could"): first in the cut order.
- **PRD 03, R8, gaps ranked by effect:** a gap names a feature assumption,
  not a product lever; the two meet in value ideation (PRD 05), where each
  feature assumption attaches to the lever it moves. Ranked gaps come then.
- **Highlighting by the company's main goal** (decision log, 2026-11-12):
  the goal comes with company setup (PRD 02).
- Dragging levers to explore, scenarios: PRD 05.

## Constraints from the tenets

- [x] **Only the model produces numbers (Tenet 1).** The ranking and every
      swing come from the engine; the analyst only proposes ranges and
      links, which are inputs a person accepts.
- [x] **Assumptions can be traced (Tenet 2).** Every lever shows its source,
      owner, confidence and date; accepted ranges are append-only and signed.
- [x] **AI suggests, humans decide (Tenet 3).** Benchmark ranges and links
      wait in the inbox until the PM accepts them.
- [ ] Tenet 4 (frozen version): not touched.
- [x] **No floating-point money (Tenet 5).** The tree runs on `Decimal`;
      swings are shown rounded, stored exact.
- [x] **All UI text from translation files** (FR13).

## Questions

**For you (product decision).**

1. **Where does the map live?** Proposed: on the **feature page**, as the
   second tab (Brief / Lever map / Case), because it's step 2 of the
   feature's journey and it highlights that feature's links. The product
   page could show the same map without highlights later; not in this spec.

**Decided by Claude as engineering choices you can't see (working agreement
4):**

- **A new operation, not a special case.** `stock` joins the engine's
  operations with its own tests, so PRD 08's zero-baseline product can use
  it too.
- **Lever values come from the product's figures**, not from the Pix case,
  except the retention trend, which only the case has today. When company
  setup arrives, the signed profile replaces them (R7).
- **Accepted ranges live per product** (`lever_ranges`, append-only); links
  live per feature (`lever_links`). Both start as suggestions on the
  feature's case, so the existing inbox handles them.
- **Recharts comes in here** (ADR 2026-11-12): one new dependency.
