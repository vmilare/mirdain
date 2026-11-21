# Intent: lever map

- **PRD:** `definitions/05-prds/04-lever-map.md` (approved 2026-11-18)
- **Started:** 2026-11-18
- **Current stage:** Built (2026-11-18). Waiting for the founder's click-through of PRD 04's "done when"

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
| U1 the product tree | [x] | [x] | [x] | [x] |
| U2 product figures and levers | [x] | [x] | [x] | [x] |
| U3 the ranking and its API | [x] | [x] | [x] | [x] |
| U4 the analyst's ranges and links | [x] | [x] | [x] | [x] |
| U5 the map screen | [x] | [x] | [x] | [x] |
| U6 demo data and fallback | [x] | [x] | [x] | [x] |

- [x] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-18: PRD 04 reviewed and approved by the founder (rank by the
  36-month contribution; benchmark ranges first; no separate mock).
  Inception drafted in one sitting, with one product question: where the
  map lives.
- 2026-11-18: inception approved by the founder; the map lives on the feature page (Brief / Lever map / Case). Tracker: "Spec for PRD 04" ticked. B1 starts.
- 2026-11-18: B1 done: U1 (8 new tests) and U2 (8 new tests), 371 in all. "Flat history" revised to "never moved".
- 2026-11-18: B2 done: U3 and U4, 10 new tests, 381 in all. Finding: flat histories fall back to ±10% and can top the ranking (interchange, tax); the screen flags unsourced ranges and the fallback pre-loads labelled benchmarks. Tracker: "lever library and ranking" ticked.
- 2026-11-18: B3 done: the map screen (Recharts 3.10.0) and the fallback's benchmarks and links; 382 tests. Tracker: "The lever map screen" ticked; "PRD 04 done" waits for the founder.
- 2026-11-20: PRD 04 closed by the founder after the click-through. Checks 1 to 5 passed (check 5, Carla read-only, by screenshot). Check 6: Claude Desktop read the map exactly (`get_lever_map`); asked to propose, it called `propose_assumption_values` (interchange base 0.70% → 0.65%, still pending) instead of a lever range or link. The founder accepted the close as is. R6 (add and hide levers) cut, as planned. Same day: the journey became the feature's only menu, with step gates, reopening with a reason and a decision record (decision log, 2026-11-20). Tracker: "PRD 04 done" ticked.
