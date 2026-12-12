# Units of work

AI-DLC stage 2.7: Units Generation.

All units are `model`: pure code in `src/model/engine/`, with unit tests
next to each file. One new TypeScript concept per unit where possible.

## Units

| Unit | Kind | What it does | Stories | New concept |
|---|---|---|---|---|
| **U1 tree** | model | Types for nodes, operations (a tagged union) and trees; the checks before a run: unknown references, duplicate ids, cycles; the order to compute nodes in (dependencies first) | S2 | An exhaustive `switch` checked with `never` (tagged unions themselves: 2026-10-29 log, §9); `Map` |
| **U2 evaluator** | model | Runs a checked tree for months 1…H, node by node in U1's order; the twelve operations; missing input values; per-month bounds | S1, S2 | Function types: one small function per operation, looked up by kind |
| **U3 standard retention tree** | model | Today's retention case written as a tree constant, plus the equivalence test against `runRetentionCase` for all three scenarios | S1 | `as const` and `satisfies`, so the tree stays a typed constant |
| **U4 switch-over** | model | `runRetentionCase`, `runScenarios` and break-even run on the engine through a thin adapter; the old formulas are deleted once the equivalence test passes; the service, API, MCP, Excel and web code don't change | S1 | The adapter pattern (keeping a function's signature while replacing what's behind it) |
| **U5 results on any tree** | model | Payback, break-even (bisection on any input) and the lever ranking (low vs high, others at base) for any tree and any result node | S3 | Sorting with a compare function (`sort((a, b) => …)`) |
| **U6 valuation** | model | NPV and EV/Sales nodes added to the standard tree, with hand-worked tests | S4 | No new concept; links the learning log for `present-value` arithmetic |

## Dependencies

```
U1 tree  ->  U2 evaluator  ->  U3 standard tree  ->  U4 switch-over
                                      |
                                      +->  U5 results on any tree
                                      +->  U6 valuation
```

U4 is the line that matters: once it passes, today's demo runs on the new
engine. U5 and U6 can follow in either order; U5 is needed first, by PRD 04
on Thu 11-19.
