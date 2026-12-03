# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source PRD:** `definitions/05-prds/05-value-ideation.md`, section R
  (approved by the founder on 2026-12-02, with net profit as the result,
  the demo case moved onto goals and costs, and company setup lower in
  the cut order).
- **Builds on:** the engine (`../261112-engine/`): trees as data,
  `findInputBreakEven`, `withValuation`; the product's model
  (`standard-product-tree.ts`) and its ranges (PRD 04); the suggestion
  inbox and analyst cards (`../261120-value-ideation/`); the journey and
  its gates.

## The idea in one paragraph

Value sizing becomes a working session per confirmed driver. The model
shows what's at stake (the prize at the band's edge, and the break-even);
the analyst brings evidence cards; the PM sets a **goal**, by default
"who it reaches × how much it moves them", each factor with pessimistic,
base and optimistic values; the analyst can propose a different **frame**
(2 to 6 factors) for a driver. Costs sit in their own panel with the same
shape. The feature's case is a **driver tree composed as data**: two
copies of the product's tree, "without" (today) and "with" (each driver
moved by its goal from launch, ramped up, and the feature's costs added),
and the result is the difference in **net profit**. Break-even, payback,
scenarios and value then come from the engine's existing functions.

## What exists today, and what changes

| Today | After this spec |
|---|---|
| The case runs the fixed retention template (chatbot share, AI cost per conversation…) for every feature | Each feature's case is composed from the product's tree, its confirmed drivers' goals and its cost lines |
| Feature assumptions are a closed list (`AssumptionKey`), created only by adopting a Claude card | Goal factors and cost lines are open-ended, typed by the PM or adopted from a card |
| Result: the feature's net impact before tax on profit, on a closed cohort | Result: the change in the product's net profit (after the tax on profit), with new users and acquisition included |
| Break-even: the retention gain only | Break-even per confirmed driver: the smallest change across the product that pays back within the bar |
| Cards: analogue, benchmark range, challenge, risk | Plus evidence (study, analogue, own data, with strength and comparability), goal, frame and cost-line proposals |
| The old case (assumptions table, `runRetentionCase`, Excel, freeze, actuals) | Kept in the code, no longer reached from value sizing; retired after the demo once the pitch builds on the new case |

## Functional requirements

### The model (pure, unit-tested)

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | R14, R15 | A **frame** is 2 to 6 factors, each with an id, a name, a unit (`share`, `count`, `brl`, `rate`, `customers`) and why. A driver frame is valid when exactly one factor has the driver's unit and every other is a `share` or a `count`; a cost frame when exactly one factor is `brl` and the rest are `share` or `count`. The default driver frame is `reach` (share) × `effect` (the driver's unit) | unit tests: valid, wrong unit, two money factors, too many factors |
| FR2 | R17 | `composeFeatureTree(product tree, drivers, costs)` returns a new tree, the product's tree left as it was: every product node twice (`without.*`, `with.*`); in "with", each driver input becomes today's value ± its goal's change × **adoption so far** (the feature's ramp from launch) × **transition so far** (the driver's own ramp from launch); the feature's costs are added before the tax on profit; `netImpact` = with's net profit − without's, and `cumulativeNetImpact` | unit tests on a small tree; the composed tree passes `checkTree` |
| FR3 | R17 | A new engine operation, `ramp` (start month, months to full): 0 before the start, then k / months until 1 | unit tests at the edges (ramp 0 = a step) |
| FR4 | R17, R20 | Cost lines: `per-customer` (frame × active customers in the "with" world × adoption so far), `monthly` (one BRL factor from launch), `one-off` (one BRL factor in a given month) | unit tests per kind |
| FR5 | R9 | Three scenarios: every goal factor and cost at its pessimistic, base or optimistic value; the business at today's values in all three (decision 2026-11-20); payback, net impact at 36 months, and value (DCF and EV/Sales through `withValuation`, on net impact and incremental net revenue) | scenario tests; value tests reuse the valuation fixtures |
| FR6 | R12 | **Break-even per driver:** the smallest change in the driver across the product that pays back by the bar's month, the other drivers held at their base goal (zero if none yet), through `findInputBreakEven`; the same three outcomes as today (found, pays at zero, out of reach) | unit tests on the three outcomes |
| FR7 | R12 | **The prize:** the change in 36-month net profit with the driver at its band's favourable end from month 1 (already computed by the lever map's swing), shown beside the break-even | reads the lever map; test that the numbers match |
| FR8 | R18 | **Band check:** for each scenario, today ± the goal's change compared with the band's ends; beyond the favourable end is flagged | unit tests: inside, at the edge, beyond |
| FR9 | — | **Measurement before the screen:** the demo case's old result (retention template) and new result (composed tree) side by side: payback and net impact per scenario, with the reasons they differ (new users and acquisition, the tax on profit, the product-average simplification) | a note in U1's code summary, shown to the founder |

### Storage, service and API

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR10 | R14, R15 | Frames are stored per feature and target (`driver:<lever>` or `cost:<id>`), append-only: the default frame needs no row; an accepted frame adds one with who, when and the source (analyst or PM); "back to the default" adds one too | storage tests; history kept |
| FR11 | R14, R16 | Goal values are stored per feature, target and factor, append-only: three values, confidence, source (manual, AI suggestion), owner, date, reason, and the **evidence cards it cites** (ids). Base between the other two (as today). A goal with no cited card and no reason is refused | service tests |
| FR12 | R18 | A flag beyond the band is kept only with a reason, stored with the values' revision | service test |
| FR13 | R23 | **The rollout, defined by the PM:** launch month and months to full adoption per feature, months for the behaviour to settle per driver goal; stored with history; no defaults: until they're set, the case and the break-even don't run and say why. The analyst's goal and rollout proposals can carry them | service tests |
| FR14 | R12–R22 | `getSizing(feature)` returns, per confirmed driver: today, band, prize, break-even, frame (and whether it's the default), each factor's values and owner, cited cards, band flags; the cost lines; the settings; what's missing. `runSizing(feature)` returns the three scenarios | service tests on Pix for seniors' shape |
| FR15 | R22 | Value sizing's gate: every confirmed driver has every factor valued, owned and defended; at least one cost line; every band flag has a reason; every card decided. Replaces "the case's missing assumptions" | journey-service tests |
| FR16 | R14, R20 | API: `GET /api/features/:id/sizing`, `GET …/sizing/results`, `PUT …/sizing/:target/frame`, `PUT …/sizing/:target/values/:factor`, `PUT …/sizing/costs/:id`, `PUT …/sizing/settings`; Finance gets 403 on writes | app tests |

### The analyst (cards and MCP)

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR17 | R13 | New suggestion kind **driver evidence**: lever, kind (study, analogue, own data), finding, strength (control-group test, before-and-after, survey, expert), comparability (country, customers, product: same / similar / different), on the driver's scale (text, a proposal), sources and date. Adopted, it's citable by goals | inbox tests |
| FR18 | R15 | New suggestion kind **frame**: target, factors (id, name, unit, why), why the default doesn't fit. Checked by FR1 on arrival; accepted, it becomes the target's frame | inbox tests |
| FR19 | R14 | New suggestion kind **goal**: target, values per factor, the evidence cards it cites, rationale, confidence. Accepted, each factor gets a revision owned by the PM, source "AI suggestion" | inbox tests |
| FR20 | R20 | New suggestion kind **cost line**: name, kind, frame and values, rationale, sources | inbox tests |
| FR21 | — | MCP: `get_sizing` and `run_sizing` replace `get_case` and `run_case` at this step; `propose_evidence`, `propose_frame`, `propose_goal`, `propose_cost`; `get_journey` lists them; `propose_insight` stays for challenges and risks | MCP tests |
| FR22 | R4 | The skill's value sizing section: the order (stake, evidence, goal, frame when needed, defence, costs) and its rules (never invent a study; say when evidence is observational; show the arithmetic to the driver's scale; propose a frame before its values; no business numbers in a goal) | read-through; a run with a real Claude |

### The screen

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR23 | R12–R19 | One panel per confirmed driver: **stake** (today, band strip, prize, break-even), **evidence** (its cards, adopted ones citable), **goal** (the frame's factors as one line, three values each, editable; the result on the band; flags), **defence** (challenge and risk cards; what the goal rests on) | screenshots at 1280 and 390 px |
| FR24 | R20 | Costs panel: cost lines and the launch and ramp settings, editable | screenshot |
| FR25 | R5, R9 | The result strip and the three scenarios stay; dragging a factor's base value reruns the composed tree in the browser, as today | what-if test: browser equals server |
| FR26 | R3 | Computed, found and suggested look different: the default frame and pending proposals in the suggested look | screenshot |
| FR27 | R21 | "Edit range" on the driver's band, with the editor from value drivers | manual check |

## Constraints from the tenets

- [x] **Model code is pure, with unit tests (Tenet 1):** composing the
      tree, the ramp, frames' unit check, break-even and band check are in
      `src/model/`, no I/O, no date.
- [x] **Traced, append-only (Tenet 2):** frames, goal values, costs and
      settings only add rows; each value names its owner, source,
      confidence and the cards it rests on.
- [x] **AI output never goes in directly (Tenet 3):** evidence, frames,
      goals and costs from Claude are suggestions until the PM accepts.
      A study's finding "on the driver's scale" is text, never a model
      input.
- [ ] Tenet 4 (frozen versions): not touched; the pitch (PRD 06) freezes
      the new case.
- [x] **No floating-point money (Tenet 5):** Decimal everywhere; the band
      strip's pixels use numbers only to place marks, as the tornadoes do.
- [x] **UI text from the locale files**, en and pt-BR.

## Questions

Answered by the PRD (founder, 2026-12-02): the result is net profit; the
demo case moves onto goals and costs; company setup moves down. Claude's
recommendations, all approved by the founder on 2026-12-02:

- **Q1. Launch and ramp-up.** *Answered by the founder (2026-12-02):* the
  PM defines them, because they say how the share of users reached grows
  and how the new behaviour settles. Two ramps: adoption per feature (costs
  per customer follow it) and the behaviour's transition per driver. No
  defaults; a rollout panel opens the step.
- **Q2. Where the analyst's evidence and the goals live.** New storage
  (frames, goal values, cost lines, settings) rather than stretching the
  assumptions table, whose keys are the old template's closed list.
  *Recommended.* The old case stays readable until it's retired.
- **Q3. The prize** is the lever map's own swing (the driver at its band's
  favourable end from month 1, no costs): one number the PM has already
  seen on the tornado. *Recommended.* The alternative, recomputing it with
  launch and ramp, is more exact but a second number for the same idea.
- **Q4. Pix for seniors' fallback evidence cards** must be real studies
  with sources, found with web search during U6, never invented; if none
  is found for a kind, the demo shows fewer cards. *Recommended.*
