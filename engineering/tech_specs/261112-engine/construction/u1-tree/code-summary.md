# Code summary: U1 tree

AI-DLC stage 3.5. Written 2026-11-12.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/model/engine/tree.ts` | The shape of a driver tree and its thirteen operations; `dependenciesOf` |
| `engineering/codebase/src/model/engine/check-tree.ts` | `checkTree`: the checks before a run, and the order to compute in |
| `tree.test.ts`, `check-tree.test.ts` (next to them) | 27 tests |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR1 (tree as data, typed operations) | `tree.ts` | `tree.test.ts`; `npm run typecheck` |
| FR2 (broken trees refused, naming the node) | `check-tree.ts` | `check-tree.test.ts`, "broken trees" |
| FR3 (deterministic) | `orderDependenciesFirst` | "gives the same order every time" |

Missing input values (also FR2) need the scenario's inputs, so they're
checked by the evaluator (U2).

## Deviations from the plan

- Cycle detection uses Kahn's algorithm (a plain loop) instead of
  recursion, so the evaluator can walk the nodes in order (tenet 8). Logged
  in `aidlc-state.md`.
- The loop restarts from the top after each placed node, so ready nodes are
  always taken in the tree's own order. That's quadratic in the number of
  nodes, which is fine for trees of a few dozen nodes.

## Learnings

`learnings/learning_log_2026-11-12.md`, sections 1-4.
