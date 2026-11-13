# Intent: engine (a driver tree described as data)

- **PRD:** none of its own. A tech spec shared by PRD 02 (company setup),
  PRD 04 (lever map), PRD 05 (value ideation) and PRD 06 (product pitch).
  Decision: `../decisions.md`, 2026-11-12, "The engine is a driver tree
  described as data".
- **Started:** 2026-11-12
- **Current stage:** Construction, U2 evaluator (next: Fri 11-13)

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
| U2 evaluator | [ ] | [ ] | [ ] | [ ] |
| U3 standard retention tree | [ ] | [ ] | [ ] | [ ] |
| U4 switch-over | [ ] | [ ] | [ ] | [ ] |
| U5 results on any tree | [ ] | [ ] | [ ] | [ ] |
| U6 valuation | [ ] | [ ] | [ ] | [ ] |

- [ ] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-12: inception drafted in one sitting, a week late (the week-1
  checkpoint rule applies: the engine build moves to Fri 11-13 → Mon 11-16).
- 2026-11-12: inception approved by the founder ("go on!"). Cycle
  detection uses a plain loop (Kahn's algorithm) instead of recursion, so
  the evaluator just walks the nodes in order (tenet 8: simple over
  clever). U1 starts the same evening.
- 2026-11-12: U1 done: 27 tests pass, typecheck clean.
