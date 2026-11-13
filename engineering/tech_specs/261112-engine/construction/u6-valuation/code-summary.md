# Code summary: U6 valuation

Written 2026-11-12.

| File | Purpose |
|---|---|
| `engineering/codebase/src/model/engine/valuation.ts` | `withValuation(tree, sources)` adds two inputs (monthly discount rate, EV/Sales multiple) and three nodes (present value of free cash flow, trailing-12 revenue, EV/Sales value); `STANDARD_RETENTION_TREE_WITH_VALUATION` (free cash flow = net impact, revenue = net revenue) |
| `valuation.test.ts` | R$ 100 a month for 12 months at 1% (R$ 1,125.51); R$ 1.2 M at 3× (R$ 3.6 M); the standard case checked against independent sums |

FR11 covered. Not wired into the screens yet: PRD 06 (the pitch) adds the
discount rate and the multiple as assumptions with sources, and shows both
values side by side.
