# Intent: value ideation

- **PRD:** `definitions/05-prds/05-value-ideation.md` (approved 2026-11-20)
- **Started:** 2026-11-20
- **Current stage:** Done (2026-11-20), except the run with a real Claude (check 8)

## Stages and approval gates

Tick a stage only after the user has approved its artifacts.

### Inception
- [x] Requirements: `inception/requirements.md`
- [x] User stories: `inception/stories.md`
- [x] Units of work: `inception/unit-of-work.md`
- [x] Bolt plan: `inception/bolt-plan.md`

### Construction (repeat per unit)
| Unit | Functional design | Code-generation plan | Unit tests | Code summary |
|---|---|---|---|---|
| U1 one source | [x] | [x] | [x] | [x] |
| U2 attached to levers | [x] | [x] | [x] | [x] |
| U3 cards | [x] | [x] | [x] | [x] |
| U4 the model in the browser | [x] | [x] | [x] | [x] |
| U5 scenarios and value | [x] | [x] | [x] | [x] |
| U6 the ideation screen | [x] | [x] | [x] | [x] |
| U7 Claude and demo data | [x] | [x] | [x] | [x] |

- [x] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-20: PRD 05 reviewed and approved by the founder: one source for
  every number, four card kinds (analogue, benchmark range, challenge,
  risk), adoption by kind, the gate (every card decided), built directly
  without a mock. Tracker: "Review PRD 05" ticked. Inception drafted in one
  sitting, with two questions: the baseline across scenarios (Q1) and the
  inputs of value (Q2).
- 2026-11-20: inception approved by the founder, with both recommendations: Q1, the baseline holds the lever's value in all three scenarios; Q2, the discount rate and the EV/Sales multiple are company settings beside the bar, entered by the Head of Product with a source. Tracker: "Spec for PRD 05" ticked. B1 starts.
- 2026-11-20: B1 done: U1 and U2, 8 new tests, 404 in all. Pix's base case still pays back in month 16 on the lever map's values (retention 98.49999…% vs 98.5%: no visible change). Tests that ran a feature's case on a product with no figures now use `attachToProductWithFigures`. Excel import skips the business rows of a feature's case. Open: a pending proposal for a business number made before the rule (the founder's #21, interchange) can't be accepted; U3 shows it as "no longer applies", with Dismiss only.
- 2026-11-20: B2 done: U3 and U5, 17 new tests, 421 in all. The demo's benchmark (retention gain halved) moves payback later than month 16, as expected. U3's concept changed from "the `in` operator" to immutability, which the code really uses. "New kinds of card" (`w4-mon-cards`) waits for the panel in B3, since its output is "cards land in the panel".
- 2026-11-20: B3 done: U4 and U6, 5 new tests, 426 in all (corrected from 431). The model runs in the browser (ADR in `tech_specs/decisions.md`); a test checks its results equal the server's. Ideation screen checked by screenshot at 1280 px as Ana and at 390 px as Carla (one column, sliders disabled). Challenges and risks don't ask for a source (they're questions, not facts). Dragging is covered by the what-if test; the founder's click-through checks it by hand. Tracker: "New kinds of card" and "Live what-if" ticked.
- 2026-11-20: B4 done: U7, 2 new tests, 428 in all. `get_journey` gives Claude the step, what blocks it and its tools; `propose_insight` takes only the four card kinds' categories; skill v2 starts every session with `get_journey`. Demo: the one "three banks" card is now three analogues, each with its own sources from the desk research. Deviation from FR15: the demo keeps the retention-gain benchmark (it carries the "what has to be true" beat, 16 → 22) instead of adding an adoption one, so the panel stays at seven cards. Tracker: "The Claude skill rewritten…" waits for a full run with a real Claude.
- 2026-11-20: the founder tested Ideation in the app: "seems to be fine". Same day, the finish panel's lines jump to what they name. Tracker: "PRD 05 musts done" ticked. Still open: check 8, a run with a real Claude on skill v2 (`get_journey` first); "The Claude skill rewritten…" stays unticked until then.
