# Code summary: U3 standard retention tree

Written 2026-11-12.

| File | Purpose |
|---|---|
| `engineering/codebase/src/model/engine/standard-retention-tree.ts` | `STANDARD_RETENTION_TREE` (19 inputs, 3 constants, 25 formulas) and `retentionInputValues` |
| `engineering/codebase/src/model/engine/retention-adapter.ts` | Runs the standard tree and maps the result to `PnlMonth` rows |
| `engineering/codebase/src/model/fixtures/golden-retention-case.json` | The golden master (see U4) |

**Equivalence (FR6):** before the original formulas were deleted, the
engine matched them in every line, every month, digit for digit and in
the same text form, in seven cases: the small case, Tarumã base, two
Tarumã variants and the demo's own pessimistic, base and optimistic
scenarios (0 mismatches out of 4,224 values).

**Deviation:** U3 introduced no new TypeScript concept; `as const` and
`satisfies` would have clashed with the house rule of explicit annotations.
