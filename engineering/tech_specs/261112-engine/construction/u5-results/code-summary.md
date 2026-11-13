# Code summary: U5 results on any tree

Written 2026-11-12.

| File | Purpose |
|---|---|
| `engineering/codebase/src/model/engine/results.ts` | `firstMonthAtOrAboveZero`; `findInputBreakEven` (bisection on any input, either end can be the paying one); `rankInputsBySwing` (low vs high, others at base, largest swing first); `withInput` |
| `results.test.ts` | A tiny shop tree: break-even on price and on cost, both edge results, ranking with a cost, stable ties |
| `src/model/break-even.ts` | The retention break-even now runs on `findInputBreakEven`, with the same digits |

FR9 and FR10 covered. PRD 04 (Thu 11-19) calls `rankInputsBySwing` and
`findInputBreakEven` on the standard tree.
