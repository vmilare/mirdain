# Intent: engine (a driver tree described as data)

- **PRD:** none of its own. A tech spec shared by PRD 02 (company setup),
  PRD 04 (lever map), PRD 05 (value ideation) and PRD 06 (product pitch).
  Decision: `../decisions.md`, 2026-11-12, "The engine is a driver tree
  described as data".
- **Started:** 2026-11-12
- **Current stage:** Done (2026-11-12). Next users: PRD 04 (ranking, break-even), PRD 02 (profiles, replay), PRD 06 (valuation)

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
| U1 tree | [x] | [x] | [x] | [x] |
| U2 evaluator | [x] | [x] | [x] | [x] |
| U3 standard retention tree | [x] | [x] | [x] | [x] |
| U4 switch-over | [x] | [x] | [x] | [x] |
| U5 results on any tree | [x] | [x] | [x] | [x] |
| U6 valuation | [x] | [x] | [x] | [x] |

- [x] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-12: inception drafted in one sitting, a week late (the week-1
  checkpoint rule applies: the engine build moves to Fri 11-13 → Mon 11-16).
- 2026-11-12: inception approved by the founder ("go on!"). Cycle
  detection uses a plain loop (Kahn's algorithm) instead of recursion, so
  the evaluator just walks the nodes in order (tenet 8: simple over
  clever). U1 starts the same evening.
- 2026-11-12: U1 done: 27 tests pass, typecheck clean.
- 2026-11-12: U2-U6 done the same evening, two days ahead of the bolt plan
  (founder: "finish until U6"). The original formulas matched the engine
  digit for digit in 7 cases before being deleted; 200 tests pass.
