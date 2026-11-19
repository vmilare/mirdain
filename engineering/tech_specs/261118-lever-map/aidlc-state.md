# Intent: lever map

- **PRD:** `definitions/05-prds/04-lever-map.md` (approved 2026-11-18)
- **Started:** 2026-11-18
- **Current stage:** Construction, bolt B3 (U5 the map screen, U6 demo data and fallback)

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
| U5 the map screen | [ ] | [ ] | [ ] | [ ] |
| U6 demo data and fallback | [ ] | [ ] | [ ] | [ ] |

- [ ] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-18: PRD 04 reviewed and approved by the founder (rank by the
  36-month contribution; benchmark ranges first; no separate mock).
  Inception drafted in one sitting, with one product question: where the
  map lives.
- 2026-11-18: inception approved by the founder; the map lives on the feature page (Brief / Lever map / Case). Tracker: "Spec for PRD 04" ticked. B1 starts.
- 2026-11-18: B1 done: U1 (8 new tests) and U2 (8 new tests), 371 in all. "Flat history" revised to "never moved".
- 2026-11-18: B2 done: U3 and U4, 10 new tests, 381 in all. Finding: flat histories fall back to ±10% and can top the ranking (interchange, tax); the screen flags unsourced ranges and the fallback pre-loads labelled benchmarks. Tracker: "lever library and ranking" ticked.
